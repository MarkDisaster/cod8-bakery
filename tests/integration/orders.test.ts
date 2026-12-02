// The rules that only hold together with the database (transactions, indexes, rate limits).

import { randomUUID } from 'node:crypto';
import type { AddressInfo, Server } from 'node:net';
import { createServer } from 'node:net';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { dayGroupOf } from '../../pocketbase/pb_hooks/lib/domain/opening-hours.js';
import type { TestServer } from './support/pocketbase';
import { DAY_MS, pragueIsoDate, startPocketBase } from './support/pocketbase';

type DayHours = { closed: boolean; opens: string; closes: string };
const OPENING_HOURS = '/api/bakery/staff/opening-hours';

const OPEN_ALL_DAY: DayHours = { closed: false, opens: '00:00', closes: '23:59' };

/** Open all day every day, so the tests don't depend on the day they run on. */
const ALWAYS_OPEN = { weekdays: OPEN_ALL_DAY, weekendsAndHolidays: OPEN_ALL_DAY };

let pocketbase: TestServer | undefined;

const call: TestServer['call'] = (...request) => {
   if (!pocketbase) {
      throw new Error('PocketBase is not running');
   }
   return pocketbase.call(...request);
};

type SmtpMessage = { recipients: string[]; data: string };

/**
 * The smallest SMTP server PocketBase's mailer talks to: no STARTTLS and no AUTH advertised,
 * so with `tls: false` and no username the client sends in plain text without signing in.
 * Collects the messages instead of delivering them.
 */
const startSmtpSink = async () => {
   const messages: SmtpMessage[] = [];
   const server: Server = createServer((socket) => {
      let buffer = '';
      let recipients: string[] = [];
      let data: string | null = null;
      socket.setEncoding('utf8');
      socket.write('220 sink ESMTP\r\n');
      socket.on('data', (chunk: string) => {
         buffer += chunk;
         if (data !== null) {
            const end = buffer.indexOf('\r\n.\r\n');
            if (end === -1) {
               return;
            }
            messages.push({ recipients, data: `${data}${buffer.slice(0, end)}` });
            buffer = buffer.slice(end + 5);
            data = null;
            recipients = [];
            socket.write('250 OK queued\r\n');
         }
         let lineEnd: number;
         while (data === null && (lineEnd = buffer.indexOf('\r\n')) !== -1) {
            const line = buffer.slice(0, lineEnd);
            buffer = buffer.slice(lineEnd + 2);
            const command = line.slice(0, 4).toUpperCase();
            if (command === 'RCPT') {
               recipients.push(/<([^>]*)>/.exec(line)?.[1] ?? '');
            }
            if (command === 'DATA') {
               data = '';
               socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
            } else if (command === 'QUIT') {
               socket.end('221 Bye\r\n');
            } else {
               socket.write('250 OK\r\n');
            }
         }
      });
   });
   await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
   return { messages, port: (server.address() as AddressInfo).port, close: () => server.close() };
};

/** Undoes quoted-printable soft line breaks, so text the mailer wrapped can be searched. */
const unwrapQuotedPrintable = (data: string) => data.replace(/=\r\n/g, '');

describe('placing orders', () => {
   const date = pragueIsoDate(new Date(Date.now() + DAY_MS));
   let staffToken: string;
   let superToken: string;
   let breadId: string;
   let rollId: string;

   const order = (overrides: Record<string, unknown> = {}) => ({
      date,
      pickupWindow: '07-09',
      customerName: 'Jana Nováková',
      phone: '600123456',
      note: '',
      lines: [{ productId: rollId, quantity: 1 }],
      clientKey: randomUUID(),
      ...overrides,
   });

   beforeAll(async () => {
      pocketbase = await startPocketBase(8099);
      ({ superToken, staffToken } = pocketbase);
      const createProduct = async (name: string, price: number) =>
         (
            await call(
               'POST',
               '/api/collections/products/records',
               { name, web_name: name, price, is_active: true, in_pos: true },
               superToken,
            )
         ).data?.id as string;
      breadId = await createProduct('Žitný chléb', 70);
      rollId = await createProduct('Rohlík', 6);
      expect((await call('PUT', OPENING_HOURS, ALWAYS_OPEN, staffToken)).status).toBe(200);

      const day = await call(
         'PUT',
         '/api/bakery/staff/day',
         {
            date,
            closed: false,
            // Before the last pickup window (11:00 Prague) of tomorrow, whatever the time now.
            orderDeadline: `${date}T08:00:00Z`,
            note: '',
            quotas: [
               { productId: breadId, preorderLimit: 5, counterExtra: 0 },
               { productId: rollId, preorderLimit: 50, counterExtra: 0 },
            ],
         },
         staffToken,
      );
      expect(day.status).toBe(204);
   });

   // Vitest runs `afterAll` also when `beforeAll` or a test failed.
   afterAll(() => {
      pocketbase?.stop();
   });

   it('never sells more loaves than the quota, even under concurrent orders', async () => {
      const results = await Promise.all(
         Array.from({ length: 30 }, () =>
            call(
               'POST',
               '/api/bakery/orders',
               order({ lines: [{ productId: breadId, quantity: 1 }] }),
               staffToken,
            ),
         ),
      );
      const created = results.filter((result) => result.status === 201);
      expect(created.length).toBe(5);
      expect(new Set(created.map((result) => result.data?.number)).size).toBe(5);
      expect(results.every((result) => result.status === 201 || result.status === 400)).toBe(true);
   });

   it('replays an idempotency key only for the same order', async () => {
      const first = order();
      const placed = await call('POST', '/api/bakery/orders', first, staffToken);
      expect(placed.status).toBe(201);

      const retried = await call('POST', '/api/bakery/orders', first, staffToken);
      expect(retried.status).toBe(200);
      expect(retried.data?.number).toBe(placed.data?.number);

      const changed = { ...first, lines: [{ productId: rollId, quantity: 2 }] };
      expect((await call('POST', '/api/bakery/orders', changed, staffToken)).status).toBe(422);
   });

   it('e-mails a confirmation once for a new order, not for its replay', async () => {
      const smtp = await startSmtpSink();
      try {
         const configured = await call(
            'PATCH',
            '/api/settings',
            {
               meta: { senderAddress: 'objednavky@example.test', senderName: 'Pekařství Lembas' },
               smtp: { enabled: true, host: '127.0.0.1', port: smtp.port, tls: false },
            },
            superToken,
         );
         expect(configured.status).toBe(200);

         const withEmail = order({ email: 'jana@example.test' });
         const placed = await call('POST', '/api/bakery/orders', withEmail, staffToken);
         expect(placed.status).toBe(201);
         // Sent before the response, outside the order's transaction.
         expect(smtp.messages).toHaveLength(1);
         expect(smtp.messages[0].recipients).toEqual(['jana@example.test']);
         expect(unwrapQuotedPrintable(smtp.messages[0].data)).toContain(
            String(placed.data?.number),
         );

         const replayed = await call('POST', '/api/bakery/orders', withEmail, staffToken);
         expect(replayed.status).toBe(200);
         const otherEmail = { ...withEmail, email: 'petr@example.test' };
         expect((await call('POST', '/api/bakery/orders', otherEmail, staffToken)).status).toBe(
            422,
         );
         expect(smtp.messages).toHaveLength(1);

         // A mail server that is down must not cost the customer the order.
         smtp.close();
         const unsent = await call(
            'POST',
            '/api/bakery/orders',
            order({ email: 'jana@example.test' }),
            staffToken,
         );
         expect(unsent.status).toBe(201);
      } finally {
         smtp.close();
      }
   });

   it('refuses an order deadline after the last pickup window has opened', async () => {
      const tooLate = await call(
         'PUT',
         '/api/bakery/staff/day',
         { date, closed: false, orderDeadline: `${date}T12:00:00Z`, note: '', quotas: [] },
         staffToken,
      );
      expect(tooLate.status).toBe(400);
      expect(
         (tooLate.data?.data as Record<string, unknown> | undefined)?.orderDeadline,
      ).toBeTruthy();
   });

   it('validates the opening hours field by field, for staff only', async () => {
      expect((await call('GET', OPENING_HOURS)).status).toBe(401);
      expect((await call('GET', OPENING_HOURS, undefined, staffToken)).data).toEqual(ALWAYS_OPEN);

      const invalid = await call(
         'PUT',
         OPENING_HOURS,
         {
            ...ALWAYS_OPEN,
            weekdays: { closed: false, opens: '13:00', closes: '07:00' },
            weekendsAndHolidays: { closed: false, opens: '07:00', closes: '24:00' },
         },
         staffToken,
      );
      expect(invalid.status).toBe(400);
      expect(Object.keys((invalid.data?.data as Record<string, unknown>) ?? {}).sort()).toEqual([
         'weekdays.closes',
         'weekendsAndHolidays.closes',
      ]);
      expect((await call('GET', OPENING_HOURS, undefined, staffToken)).data).toEqual(ALWAYS_OPEN);
   });

   it("closes today for customers after the day's closing time, but not for staff", async () => {
      const today = pragueIsoDate(new Date());
      const day = await call(
         'PUT',
         '/api/bakery/staff/day',
         {
            date: today,
            closed: false,
            orderDeadline: '',
            note: '',
            quotas: [{ productId: rollId, preorderLimit: 10, counterExtra: 0 }],
         },
         staffToken,
      );
      expect(day.status).toBe(204);
      // Closing a minute after midnight: today's shop has already closed (unless the test runs
      // in the first minute of the day in Prague).
      const hours = { closed: false, opens: '00:00', closes: '00:01' };
      try {
         const saved = await call(
            'PUT',
            OPENING_HOURS,
            { ...ALWAYS_OPEN, [dayGroupOf(today)]: hours },
            staffToken,
         );
         expect(saved.status).toBe(200);

         const availability = await call('GET', `/api/bakery/availability?date=${today}`);
         expect(availability.data).toMatchObject({
            isOpen: false,
            closedReason: 'after_hours',
            hours,
         });
         // Nothing left to do today: the day list starts tomorrow.
         const days = (await call('GET', '/api/bakery/days')).data?.days as Array<
            Record<string, unknown>
         >;
         expect(days.map((entry) => entry.date)).not.toContain(today);
         expect(days[0]?.date).toBe(date);

         const staffDay = await call(
            'GET',
            `/api/bakery/staff/day?date=${today}`,
            undefined,
            staffToken,
         );
         expect(staffDay.data?.hours).toEqual(hours);
         const phoneOrder = await call(
            'POST',
            '/api/bakery/orders',
            order({ date: today }),
            staffToken,
         );
         expect(phoneOrder.status).toBe(201);
      } finally {
         await call('PUT', OPENING_HOURS, ALWAYS_OPEN, staffToken);
      }
   });

   it('shows a day in a closed group as not baked to customers, but lets staff record orders', async () => {
      const closedWeek = {
         ...ALWAYS_OPEN,
         [dayGroupOf(date)]: { closed: true, opens: '07:00', closes: '13:00' },
      };
      try {
         expect((await call('PUT', OPENING_HOURS, closedWeek, staffToken)).status).toBe(200);

         const days = await call('GET', '/api/bakery/days');
         expect(days.data?.openingHours).toEqual(closedWeek);
         expect(
            (days.data?.days as Array<Record<string, unknown>>).some(
               (entry) => entry.date === date,
            ),
         ).toBe(false);
         expect((await call('GET', `/api/bakery/availability?date=${date}`)).data).toMatchObject({
            isOpen: false,
            closedReason: 'closed',
            reason: 'Tento den nepečeme.',
         });

         // No closing time that day: the deadline is capped by the last pickup window only.
         const staffDay = await call(
            'GET',
            `/api/bakery/staff/day?date=${date}`,
            undefined,
            staffToken,
         );
         expect(staffDay.data?.hours).toMatchObject({ closed: true });
         expect((await call('POST', '/api/bakery/orders', order(), staffToken)).status).toBe(201);
      } finally {
         await call('PUT', OPENING_HOURS, ALWAYS_OPEN, staffToken);
      }
   });

   it('applies the weekend and holiday hours to a public holiday and names it for staff', async () => {
      const christmasEve = '2026-12-24';
      const closedHolidays = {
         weekdays: OPEN_ALL_DAY,
         weekendsAndHolidays: { closed: true, opens: '07:00', closes: '13:00' },
      };
      try {
         expect((await call('PUT', OPENING_HOURS, closedHolidays, staffToken)).status).toBe(200);
         expect(
            (await call('GET', `/api/bakery/availability?date=${christmasEve}`)).data,
         ).toMatchObject({ isOpen: false, closedReason: 'closed', reason: 'Tento den nepečeme.' });
         const staffDay = await call(
            'GET',
            `/api/bakery/staff/day?date=${christmasEve}`,
            undefined,
            staffToken,
         );
         expect(staffDay.data).toMatchObject({
            holiday: 'Štědrý den',
            hours: closedHolidays.weekendsAndHolidays,
         });
         const workday = await call(
            'GET',
            '/api/bakery/staff/day?date=2026-12-22',
            undefined,
            staffToken,
         );
         expect(workday.data).toMatchObject({ holiday: '', hours: OPEN_ALL_DAY });
      } finally {
         await call('PUT', OPENING_HOURS, ALWAYS_OPEN, staffToken);
      }
   });

   it('shows a new POS item only on the board: hidden in the price list, not orderable', async () => {
      const created = await call(
         'POST',
         '/api/collections/products/records',
         {
            name: 'Vánočka 500 g',
            price: 180,
            pos_id: 'pos-vanocka',
            pos_category: 'Sladké pečivo',
            in_pos: true,
            web_decided: false,
         },
         superToken,
      );
      const productId = created.data?.id as string;
      const status = await call('GET', '/api/bakery/staff/pos/status', undefined, staffToken);
      expect(status.data?.awaitingDecision).toContainEqual({
         productId,
         name: 'Vánočka 500 g',
         price: 180,
         posCategory: 'Sladké pečivo',
      });

      const publishPath = `/api/bakery/staff/products/${productId}/publish`;
      const nowhere = await call(
         'POST',
         publishPath,
         { onMenu: false, onBoard: false },
         staffToken,
      );
      expect(nowhere.status).toBe(400);
      const published = await call(
         'POST',
         publishPath,
         { category: '', onBoard: true },
         staffToken,
      );
      expect(published.data).toEqual({
         webName: 'Vánočka',
         category: 'Sladké pečivo',
         onMenu: false,
         onBoard: true,
      });

      const content = (await call('GET', '/api/collections/obsah/records?perPage=1')).data
         ?.items as Array<{
         cenik: Array<{ nazev: string; polozky: Array<Record<string, unknown>> }>;
         tabule: { polozky: Array<Record<string, unknown>> };
      }>;
      const sweet = content[0].cenik.find((category) => category.nazev === 'Sladké pečivo');
      expect(sweet?.polozky.at(-1)).toEqual({
         nazev: 'Vánočka',
         popis: '500 g',
         cena: 180,
         skryto: true,
         tabule: true,
      });
      expect(content[0].tabule.polozky.at(-1)).toEqual({
         nazev: 'Vánočka',
         popis: '500 g',
         cena: 180,
      });
      const product = await call(
         'GET',
         `/api/collections/products/records/${productId}`,
         undefined,
         superToken,
      );
      expect(product.data).toMatchObject({ web_decided: true, is_active: false });
   });

   it('makes a new POS item orderable once it is in the price list', async () => {
      const created = await call(
         'POST',
         '/api/collections/products/records',
         { name: 'Mazanec 400 g', price: 120, pos_id: 'pos-mazanec', in_pos: true },
         superToken,
      );
      const productId = created.data?.id as string;
      const published = await call(
         'POST',
         `/api/bakery/staff/products/${productId}/publish`,
         { category: 'Sladké pečivo', onMenu: true, onBoard: true },
         staffToken,
      );
      expect(published.status).toBe(200);
      const product = await call(
         'GET',
         `/api/collections/products/records/${productId}`,
         undefined,
         superToken,
      );
      expect(product.data).toMatchObject({ is_active: true, category: 'Sladké pečivo' });
   });

   it('stores the POS price when the offer is saved with a stale one', async () => {
      type Item = { nazev: string; cena: number };
      type Content = {
         id: string;
         cenik: Array<{ nazev: string; polozky: Item[] }>;
         tabule: { polozky: Item[] };
      };
      const readContent = async () =>
         (
            (await call('GET', '/api/collections/obsah/records?perPage=1')).data?.items as Content[]
         )[0];
      const priceOf = (items: Item[], name: string) =>
         items.find((item) => item.nazev === name)?.cena;
      // Mazanec is sold by the POS for 120 (the test above); Koláček is not a POS item here.
      const withPrices = (items: Item[]) =>
         items.map((item) => {
            if (item.nazev === 'Mazanec') {
               return { ...item, cena: 99 };
            }
            return item.nazev === 'Koláček' ? { ...item, cena: 31 } : item;
         });

      const content = await readContent();
      const saved = await call(
         'PATCH',
         `/api/collections/obsah/records/${content.id}`,
         {
            cenik: content.cenik.map((category) => ({
               ...category,
               polozky: withPrices(category.polozky),
            })),
            tabule: { ...content.tabule, polozky: withPrices(content.tabule.polozky) },
         },
         staffToken,
      );
      expect(saved.status).toBe(200);

      const stored = await readContent();
      const menuItems = stored.cenik.flatMap((category) => category.polozky);
      expect(priceOf(menuItems, 'Mazanec')).toBe(120);
      expect(priceOf(stored.tabule.polozky, 'Mazanec')).toBe(120);
      expect(priceOf(menuItems, 'Koláček')).toBe(31);
   });

   it('changes an order only through the status route, never through the collection API', async () => {
      const placed = await call('POST', '/api/bakery/orders', order(), staffToken);
      expect(placed.status).toBe(201);
      const recordPath = `/api/collections/orders/records/${String(placed.data?.id)}`;

      for (const change of [
         { pickup_window: '09-11' },
         { customer_name: 'Někdo jiný' },
         { status: 'picked_up' },
      ]) {
         expect((await call('PATCH', recordPath, change, staffToken)).status).toBe(403);
      }
      expect((await call('GET', recordPath, undefined, staffToken)).data).toMatchObject({
         pickup_window: '07-09',
         customer_name: 'Jana Nováková',
         status: 'pending',
      });

      const statusPath = `/api/bakery/staff/orders/${String(placed.data?.id)}/status`;
      for (const status of ['picked_up', 'pending', 'cancelled']) {
         const changed = await call('POST', statusPath, { status }, staffToken);
         expect(changed.data).toEqual({ id: placed.data?.id, status });
      }
   });

   it('keeps the price a piece was ordered for when the POS price changes later', async () => {
      const priceDate = pragueIsoDate(new Date(Date.now() + 4 * DAY_MS));
      const day = await call(
         'PUT',
         '/api/bakery/staff/day',
         {
            date: priceDate,
            closed: false,
            orderDeadline: `${priceDate}T08:00:00Z`,
            note: '',
            quotas: [{ productId: rollId, preorderLimit: 10, counterExtra: 0 }],
         },
         staffToken,
      );
      expect(day.status).toBe(204);
      const rolls = order({ date: priceDate, lines: [{ productId: rollId, quantity: 3 }] });
      const placed = await call('POST', '/api/bakery/orders', rolls, staffToken);
      expect(placed.data?.total).toBe(18);

      const productPath = `/api/collections/products/records/${rollId}`;
      try {
         expect((await call('PATCH', productPath, { price: 8 }, superToken)).status).toBe(200);

         const pickup = await call(
            'GET',
            `/api/bakery/staff/pickup?date=${priceDate}`,
            undefined,
            staffToken,
         );
         const [listed] = pickup.data?.orders as Array<{ items: Array<{ price: number }> }>;
         expect(listed.items).toEqual([expect.objectContaining({ quantity: 3, price: 6 })]);
         // The replayed order answers with what was agreed, not with today's price.
         const replayed = await call('POST', '/api/bakery/orders', rolls, staffToken);
         expect(replayed.status).toBe(200);
         expect(replayed.data?.total).toBe(18);
      } finally {
         await call('PATCH', productPath, { price: 6 }, superToken);
      }
   });

   it('reinstates a cancelled order only while it still fits the quota', async () => {
      const laterDate = pragueIsoDate(new Date(Date.now() + 2 * DAY_MS));
      const day = await call(
         'PUT',
         '/api/bakery/staff/day',
         {
            date: laterDate,
            closed: false,
            orderDeadline: `${laterDate}T08:00:00Z`,
            note: '',
            quotas: [{ productId: breadId, preorderLimit: 1, counterExtra: 0 }],
         },
         staffToken,
      );
      expect(day.status).toBe(204);
      const loaf = () => order({ date: laterDate, lines: [{ productId: breadId, quantity: 1 }] });
      const statusPath = (id: unknown) => `/api/bakery/staff/orders/${String(id)}/status`;
      const setStatus = (id: unknown, status: string, token?: string) =>
         call('POST', statusPath(id), { status }, token);

      const first = await call('POST', '/api/bakery/orders', loaf(), staffToken);
      expect(first.status).toBe(201);
      expect((await setStatus(first.data?.id, 'cancelled')).status).toBe(401);
      expect((await setStatus(first.data?.id, 'cancelled', staffToken)).data).toEqual({
         id: first.data?.id,
         status: 'cancelled',
      });

      // The freed loaf goes to someone else, so the first order no longer fits.
      const second = await call('POST', '/api/bakery/orders', loaf(), staffToken);
      expect(second.status).toBe(201);
      expect((await setStatus(first.data?.id, 'pending', staffToken)).status).toBe(400);
      expect((await setStatus(first.data?.id, 'picked_up', staffToken)).status).toBe(400);

      expect((await setStatus(second.data?.id, 'cancelled', staffToken)).status).toBe(200);
      expect((await setStatus(first.data?.id, 'pending', staffToken)).data).toEqual({
         id: first.data?.id,
         status: 'pending',
      });
      expect((await setStatus(first.data?.id, 'unknown', staffToken)).status).toBe(400);
      expect((await setStatus('missing00000000', 'pending', staffToken)).status).toBe(404);
   });

   it('lists the next three baking days, with days not set up in Plán pečení shown but not orderable', async () => {
      // Other tests set up today, tomorrow (`date`) and the day after in Plán pečení. Closing today's
      // shop a minute after midnight drops today from the list (as in the after-hours test), so
      // the list runs from tomorrow and its third day is one no test sets up.
      const today = pragueIsoDate(new Date());
      const next = Array.from({ length: 3 }, (_, offset) =>
         pragueIsoDate(new Date(Date.now() + (offset + 1) * DAY_MS)),
      );
      const unset = next[2] ?? '';
      const unsetDay = await call(
         'GET',
         `/api/bakery/staff/day?date=${unset}`,
         undefined,
         staffToken,
      );
      expect(unsetDay.data?.exists).toBe(false);

      const hours = { closed: false, opens: '00:00', closes: '00:01' };
      try {
         const saved = await call(
            'PUT',
            OPENING_HOURS,
            { ...ALWAYS_OPEN, [dayGroupOf(today)]: hours },
            staffToken,
         );
         expect(saved.status).toBe(200);

         const days = (await call('GET', '/api/bakery/days')).data?.days as Array<
            Record<string, unknown>
         >;
         expect(days.map((entry) => entry.date)).toEqual(next);
         expect(days.find((entry) => entry.date === date)).toMatchObject({ isOpen: true });
         expect(days.find((entry) => entry.date === unset)).toEqual({
            date: unset,
            isOpen: false,
            closedReason: 'no_preorders',
            orderDeadline: '',
         });
         expect((await call('GET', `/api/bakery/availability?date=${unset}`)).data).toMatchObject({
            isOpen: false,
            closedReason: 'no_preorders',
            reason: 'Na tento den se pečivo zatím zamluvit nedá — koupíte ho v prodejně.',
            products: [],
         });
      } finally {
         await call('PUT', OPENING_HOURS, ALWAYS_OPEN, staffToken);
      }
   });

   it('tells the website how long orders are kept', async () => {
      expect((await call('GET', '/api/bakery/days')).data?.retentionDays).toBe(30);
   });

   it('limits how often a guest can submit the order form', async () => {
      const statuses: number[] = [];
      for (let attempt = 0; attempt < 6; attempt += 1) {
         statuses.push((await call('POST', '/api/bakery/orders', {})).status);
      }
      expect(statuses).toEqual([400, 400, 400, 400, 400, 429]);
   });
});

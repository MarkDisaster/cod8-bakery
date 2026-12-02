import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { dayGroupOf } from '../../pocketbase/pb_hooks/lib/domain/opening-hours.js';
import type { TestServer } from './support/pocketbase';
import { DAY_MS, pragueIsoDate, startPocketBase } from './support/pocketbase';

const OPEN_ALL_DAY = { closed: false, opens: '00:00', closes: '23:59' };
const ALWAYS_OPEN = { weekdays: OPEN_ALL_DAY, weekendsAndHolidays: OPEN_ALL_DAY };
const OPENING_HOURS = '/api/bakery/staff/opening-hours';
const DEFAULT_DAY = '/api/bakery/staff/default-day';

/** A date `offset` days from today in Prague. Each test plans its own, so they do not share a day. */
const dateIn = (offset: number) => pragueIsoDate(new Date(Date.now() + offset * DAY_MS));

/** "YYYY-MM-DD HH:MM" on Prague's wall clock (the `sv-SE` locale formats it that way). */
const pragueWallClock = (instant: unknown) =>
   new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Europe/Prague',
      dateStyle: 'short',
      timeStyle: 'short',
   }).format(new Date(String(instant)));

describe('the default day', () => {
   let pocketbase: TestServer | undefined;
   let staffToken: string;
   let breadId: string;
   let rollId: string;

   const call: TestServer['call'] = (...request) => {
      if (!pocketbase) {
         throw new Error('PocketBase is not running');
      }
      return pocketbase.call(...request);
   };

   const order = (date: string, quantity: number) => ({
      date,
      pickupWindow: '07-09',
      customerName: 'Jana Nováková',
      phone: '600123456',
      note: '',
      lines: [{ productId: breadId, quantity }],
      clientKey: randomUUID(),
   });

   /** Bread: `breadLimit` to pre-order and 20 for the counter; rolls for the counter only. */
   const saveDefaultDay = async (breadLimit: number) => {
      const saved = await call(
         'PUT',
         DEFAULT_DAY,
         {
            quotas: [
               { productId: breadId, preorderLimit: breadLimit, counterExtra: 20 },
               { productId: rollId, preorderLimit: 0, counterExtra: 200 },
            ],
         },
         staffToken,
      );
      expect(saved.status).toBe(204);
   };

   const staffDay = async (date: string) =>
      (await call('GET', `/api/bakery/staff/day?date=${date}`, undefined, staffToken)).data;

   const breadLeft = async (date: string) => {
      const products = (await call('GET', `/api/bakery/availability?date=${date}`)).data
         ?.products as Array<{ productId: string; remaining: number }>;
      return products.find((product) => product.productId === breadId)?.remaining;
   };

   beforeAll(async () => {
      pocketbase = await startPocketBase(8097);
      staffToken = pocketbase.staffToken;
      const { superToken } = pocketbase;
      const createProduct = async (name: string, price: number, sortOrder: number) =>
         (
            await call(
               'POST',
               '/api/collections/products/records',
               {
                  name,
                  web_name: name,
                  price,
                  sort_order: sortOrder,
                  is_active: true,
                  in_pos: true,
               },
               superToken,
            )
         ).data?.id as string;
      breadId = await createProduct('Žitný chléb', 70, 1);
      rollId = await createProduct('Rohlík', 6, 2);
      expect((await call('PUT', OPENING_HOURS, ALWAYS_OPEN, staffToken)).status).toBe(200);
   });

   // Vitest runs `afterAll` also when `beforeAll` or a test failed.
   afterAll(() => {
      pocketbase?.stop();
   });

   it('plans a day nobody set up: orders until the day before at 17:00, the rest for the counter', async () => {
      await saveDefaultDay(5);
      const date = dateIn(2);
      const deadline = `${dateIn(1)} 17:00`;

      const day = await staffDay(date);
      expect(day).toMatchObject({ exists: false, usesDefaults: true, closed: false });
      expect(pragueWallClock(day?.orderDeadline)).toBe(deadline);
      expect(day?.products).toEqual([
         expect.objectContaining({ productId: breadId, preorderLimit: 5, counterExtra: 20 }),
         expect.objectContaining({ productId: rollId, preorderLimit: 0, counterExtra: 200 }),
      ]);

      const days = (await call('GET', '/api/bakery/days')).data?.days as Array<
         Record<string, unknown>
      >;
      const listed = days.find((entry) => entry.date === date);
      expect(listed).toMatchObject({ isOpen: true, closedReason: '' });
      expect(pragueWallClock(listed?.orderDeadline)).toBe(deadline);

      const availability = (await call('GET', `/api/bakery/availability?date=${date}`)).data;
      expect(availability).toMatchObject({
         isOpen: true,
         products: [{ productId: breadId, remaining: 5 }],
         counterOnly: [{ productId: rollId }],
      });

      const sheet = await call(
         'GET',
         `/api/bakery/staff/production?date=${date}`,
         undefined,
         staffToken,
      );
      expect(sheet.data?.rows).toEqual([
         expect.objectContaining({ productId: breadId, ordered: 0, counterExtra: 20, total: 20 }),
         expect.objectContaining({ productId: rollId, ordered: 0, counterExtra: 200, total: 200 }),
      ]);
   });

   it("gives the day its own quotas with its first order, which later changes of the default don't move", async () => {
      await saveDefaultDay(5);
      const date = dateIn(3);

      // An order that does not fit creates nothing: the day keeps following the default.
      const refused = await call('POST', '/api/bakery/orders', order(date, 6), staffToken);
      expect(refused.status).toBe(400);
      expect(await staffDay(date)).toMatchObject({ exists: false, usesDefaults: true });

      const placed = await call('POST', '/api/bakery/orders', order(date, 2));
      expect(placed.status).toBe(201);
      const day = await staffDay(date);
      expect(day).toMatchObject({ exists: true, usesDefaults: false });
      expect(day?.products).toContainEqual(
         expect.objectContaining({ productId: breadId, preorderLimit: 5, ordered: 2 }),
      );

      await saveDefaultDay(9);
      expect(await breadLeft(date)).toBe(3);
      expect(await breadLeft(dateIn(4))).toBe(9);
   });

   it('never oversells a day that concurrent first orders create', async () => {
      await saveDefaultDay(5);
      const date = dateIn(5);

      const results = await Promise.all(
         Array.from({ length: 30 }, () =>
            call('POST', '/api/bakery/orders', order(date, 1), staffToken),
         ),
      );
      const created = results.filter((result) => result.status === 201);
      expect(created.length).toBe(5);
      expect(new Set(created.map((result) => result.data?.number)).size).toBe(5);
      expect(results.every((result) => result.status === 201 || result.status === 400)).toBe(true);
      expect(await breadLeft(date)).toBe(0);
   });

   it('keeps the public form within the days the website looks ahead; staff plan further', async () => {
      await saveDefaultDay(5);
      const date = dateIn(20);

      const fromWeb = await call('POST', '/api/bakery/orders', order(date, 1));
      expect(fromWeb.status).toBe(400);
      expect(fromWeb.data?.message).toBe('Na tento den se zatím objednávat nedá.');
      expect((await staffDay(date))?.exists).toBe(false);

      const byPhone = await call('POST', '/api/bakery/orders', order(date, 1), staffToken);
      expect(byPhone.status).toBe(201);
   });

   it('leaves a day the shop is closed to be set up by hand', async () => {
      await saveDefaultDay(5);
      const weekendDay = Array.from({ length: 7 }, (_, offset) => dateIn(offset + 6)).find(
         (date) => dayGroupOf(date) === 'weekendsAndHolidays',
      );
      expect(weekendDay).toBeDefined();
      try {
         const closed = { ...OPEN_ALL_DAY, closed: true };
         const saved = await call(
            'PUT',
            OPENING_HOURS,
            { ...ALWAYS_OPEN, weekendsAndHolidays: closed },
            staffToken,
         );
         expect(saved.status).toBe(200);

         expect(await staffDay(String(weekendDay))).toMatchObject({
            exists: false,
            usesDefaults: false,
         });
         const sheet = await call(
            'GET',
            `/api/bakery/staff/production?date=${weekendDay}`,
            undefined,
            staffToken,
         );
         expect(sheet.data?.rows).toEqual([]);
      } finally {
         await call('PUT', OPENING_HOURS, ALWAYS_OPEN, staffToken);
      }
   });
});

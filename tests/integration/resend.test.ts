// E-mail through the Resend HTTPS API (`pb_hooks/mail.pb.js`), for hosts that block SMTP.

import { randomUUID } from 'node:crypto';
import type { IncomingMessage, Server } from 'node:http';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { TestServer } from './support/pocketbase';
import { DAY_MS, pragueIsoDate, startPocketBase } from './support/pocketbase';

type ResendRequest = { authorization: string; body: Record<string, unknown> };

const API_KEY = 're_test_key';
const OPEN_ALL_DAY = { closed: false, opens: '00:00', closes: '23:59' };

const readBody = (request: IncomingMessage) =>
   new Promise<string>((resolve) => {
      let body = '';
      request.setEncoding('utf8');
      request.on('data', (chunk: string) => (body += chunk));
      request.on('end', () => resolve(body));
   });

/** Stands in for api.resend.com: records each request and answers like Resend does. */
const startResendSink = async () => {
   const requests: ResendRequest[] = [];
   const server: Server = createServer(async (request, response) => {
      requests.push({
         authorization: request.headers.authorization ?? '',
         body: JSON.parse(await readBody(request)),
      });
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ id: randomUUID() }));
   });
   await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
   return { requests, port: (server.address() as AddressInfo).port, close: () => server.close() };
};

describe('e-mail through Resend', () => {
   let pocketbase: TestServer | undefined;
   let sink: Awaited<ReturnType<typeof startResendSink>> | undefined;
   let superToken: string;
   let staffToken: string;
   let requests: ResendRequest[] = [];

   const call: TestServer['call'] = (...request) => {
      if (!pocketbase) {
         throw new Error('PocketBase is not running');
      }
      return pocketbase.call(...request);
   };

   beforeAll(async () => {
      sink = await startResendSink();
      ({ requests } = sink);
      pocketbase = await startPocketBase(8097, {
         RESEND_API_KEY: API_KEY,
         RESEND_API_URL: `http://127.0.0.1:${sink.port}/emails`,
      });
      const configured = await call(
         'PATCH',
         '/api/settings',
         { meta: { senderAddress: 'lembas@example.test', senderName: 'Pekařství Lembas' } },
         pocketbase.superToken,
      );
      expect(configured.status).toBe(200);
      ({ superToken, staffToken } = pocketbase);
   });

   afterAll(() => {
      pocketbase?.stop();
      sink?.close();
   });

   it('sends the order confirmation over HTTPS while SMTP stays off', async () => {
      const date = pragueIsoDate(new Date(Date.now() + DAY_MS));
      const product = await call(
         'POST',
         '/api/collections/products/records',
         { name: 'Rohlík', web_name: 'Rohlík', price: 6, is_active: true, in_pos: true },
         superToken,
      );
      const hours = { weekdays: OPEN_ALL_DAY, weekendsAndHolidays: OPEN_ALL_DAY };
      expect((await call('PUT', '/api/bakery/staff/opening-hours', hours, staffToken)).status).toBe(
         200,
      );
      const day = await call(
         'PUT',
         '/api/bakery/staff/day',
         {
            date,
            closed: false,
            orderDeadline: `${date}T08:00:00Z`,
            note: '',
            quotas: [{ productId: product.data?.id, preorderLimit: 10, counterExtra: 0 }],
         },
         staffToken,
      );
      expect(day.status).toBe(204);

      const placed = await call(
         'POST',
         '/api/bakery/orders',
         {
            date,
            pickupWindow: '07-09',
            customerName: 'Jana Nováková',
            phone: '600123456',
            email: 'jana@example.test',
            note: '',
            lines: [{ productId: product.data?.id, quantity: 2 }],
            clientKey: randomUUID(),
         },
         staffToken,
      );
      expect(placed.status).toBe(201);

      expect(requests).toHaveLength(1);
      const [request] = requests;
      expect(request.authorization).toBe(`Bearer ${API_KEY}`);
      expect(request.body.from).toBe('Pekařství Lembas <lembas@example.test>');
      expect(request.body.to).toEqual(['jana@example.test']);
      expect(String(request.body.text)).toContain(String(placed.data?.number));
   });
});

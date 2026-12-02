// `prague-time.js` uses PocketBase's JSVM API (`DateTime`, `Timezone`), so it is tested inside
// a real PocketBase: a temporary hooks directory holds only a probe route that requires the
// real module and returns its results.

import type { ChildProcess } from 'node:child_process';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const POCKETBASE_DIR = fileURLToPath(new URL('../../pocketbase/', import.meta.url));
const POCKETBASE = join(POCKETBASE_DIR, 'pocketbase');
const PRAGUE_TIME = join(POCKETBASE_DIR, 'pb_hooks', 'lib', 'domain', 'prague-time.js');
const BASE_URL = 'http://127.0.0.1:8098';

// Hook handlers run in isolated contexts, so the module is required inside the handler.
const PROBE_HOOK = `
routerAdd('GET', '/probe/prague-iso-date', (e) => {
   const { pragueIsoDate } = require(${JSON.stringify(PRAGUE_TIME)});
   return e.json(200, { result: pragueIsoDate(new Date(e.request.url.query().get('instant'))) });
});
routerAdd('GET', '/probe/prague-time', (e) => {
   const { pragueTime } = require(${JSON.stringify(PRAGUE_TIME)});
   const query = e.request.url.query();
   return e.json(200, { result: pragueTime(query.get('date'), query.get('time')).toISOString() });
});
`;

const probe = async (path: string, params: Record<string, string>) => {
   const response = await fetch(`${BASE_URL}${path}?${new URLSearchParams(params)}`);
   expect(response.status).toBe(200);
   return ((await response.json()) as { result: string }).result;
};

describe('prague-time.js inside PocketBase', () => {
   let dir: string | undefined;
   let server: ChildProcess | undefined;

   beforeAll(async () => {
      dir = mkdtempSync(join(tmpdir(), 'bakery-prague-time-'));
      const hooksDir = join(dir, 'pb_hooks');
      mkdirSync(hooksDir);
      writeFileSync(join(hooksDir, 'probe.pb.js'), PROBE_HOOK);
      const args = [
         '--dir',
         join(dir, 'pb_data'),
         '--hooksDir',
         hooksDir,
         '--migrationsDir',
         join(dir, 'pb_migrations'),
      ];
      // Without a superuser, `serve` opens the superuser installer in the browser.
      execFileSync(POCKETBASE, [
         'superuser',
         'upsert',
         'admin@example.test',
         randomUUID(),
         ...args,
      ]);
      server = spawn(POCKETBASE, ['serve', '--http', '127.0.0.1:8098', ...args], {
         stdio: 'ignore',
      });
      for (let attempt = 0; attempt < 50; attempt += 1) {
         const healthy = await fetch(`${BASE_URL}/api/health`).then(
            (response) => response.ok,
            () => false,
         );
         if (healthy) {
            break;
         }
         await new Promise((resolve) => setTimeout(resolve, 100));
      }
   });

   // Vitest runs `afterAll` also when `beforeAll` or a test failed.
   afterAll(() => {
      server?.kill();
      if (dir) {
         rmSync(dir, { recursive: true, force: true });
      }
   });

   it('gives the Prague calendar day in winter and summer time, across both switches', async () => {
      const cases = [
         ['2026-01-14T22:59:59Z', '2026-01-14'], // 23:59 CET
         ['2026-01-14T23:00:00Z', '2026-01-15'], // 00:00 CET
         ['2026-07-14T21:59:59Z', '2026-07-14'], // 23:59 CEST
         ['2026-07-14T22:00:00Z', '2026-07-15'], // 00:00 CEST
         ['2026-03-28T22:59:59Z', '2026-03-28'], // 23:59 CET, night before summer time
         ['2026-03-28T23:00:00Z', '2026-03-29'], // 00:00 CET, the day of the switch
         ['2026-03-29T21:59:59Z', '2026-03-29'], // 23:59 CEST, first summer-time evening
         ['2026-03-29T22:00:00Z', '2026-03-30'], // 00:00 CEST
         ['2026-10-24T21:59:59Z', '2026-10-24'], // 23:59 CEST, night before winter time
         ['2026-10-24T22:00:00Z', '2026-10-25'], // 00:00 CEST, the day of the switch
         ['2026-10-25T22:59:59Z', '2026-10-25'], // 23:59 CET, first winter-time evening
         ['2026-10-25T23:00:00Z', '2026-10-26'], // 00:00 CET
      ];
      for (const [instant, expected] of cases) {
         expect(await probe('/probe/prague-iso-date', { instant }), instant).toBe(expected);
      }
   });

   it('turns a Prague wall-clock time into the right instant, across both switches', async () => {
      const cases = [
         ['2026-12-01', '11:00', '2026-12-01T10:00:00.000Z'], // CET
         ['2026-07-01', '11:00', '2026-07-01T09:00:00.000Z'], // CEST
         ['2026-03-28', '07:00', '2026-03-28T06:00:00.000Z'], // last CET morning
         ['2026-03-29', '07:00', '2026-03-29T05:00:00.000Z'], // first CEST morning
         ['2026-10-24', '07:00', '2026-10-24T05:00:00.000Z'], // last CEST morning
         ['2026-10-25', '07:00', '2026-10-25T06:00:00.000Z'], // first CET morning
      ];
      for (const [date, time, expected] of cases) {
         expect(await probe('/probe/prague-time', { date, time }), `${date} ${time}`).toBe(
            expected,
         );
      }
   });
});

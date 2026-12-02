// A real PocketBase with the repo's migrations and hooks on an empty database in a temporary
// folder, with a staff account and a superuser signed in.

import type { ChildProcess } from 'node:child_process';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export type ApiResponse = { status: number; data: Record<string, unknown> | null };

export type TestServer = {
   call: (method: string, path: string, body?: unknown, token?: string) => Promise<ApiResponse>;
   staffToken: string;
   superToken: string;
   stop: () => void;
};

const POCKETBASE_DIR = fileURLToPath(new URL('../../../pocketbase/', import.meta.url));
const POCKETBASE = join(POCKETBASE_DIR, 'pocketbase');
const STAFF = { email: 'staff@example.test', password: randomUUID() };
const SUPERUSER = { email: 'admin@example.test', password: randomUUID() };

export const DAY_MS = 24 * 60 * 60 * 1000;

// "YYYY-MM-DD" in Prague. The server's `prague-time.js` runs only in PocketBase's JSVM, so the
// test side uses Node's `Intl` (the `en-CA` locale formats dates as ISO 8601).
export const pragueIsoDate = (instant: Date) =>
   new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague' }).format(instant);

/** Each test file gets its own port, so a server left over by another file cannot answer. */
export const startPocketBase = async (
   port: number,
   extraEnv: Record<string, string> = {},
): Promise<TestServer> => {
   const baseUrl = `http://127.0.0.1:${port}`;
   const dataDir = mkdtempSync(join(tmpdir(), 'bakery-integration-'));
   const env = {
      ...process.env,
      STAFF_EMAIL: STAFF.email,
      STAFF_PASSWORD: STAFF.password,
      ...extraEnv,
   };
   const args = [
      '--dir',
      dataDir,
      '--hooksDir',
      join(POCKETBASE_DIR, 'pb_hooks'),
      '--migrationsDir',
      join(POCKETBASE_DIR, 'pb_migrations'),
   ];
   let server: ChildProcess | undefined;
   const stop = () => {
      server?.kill();
      rmSync(dataDir, { recursive: true, force: true });
   };

   const call: TestServer['call'] = async (method, path, body, token) => {
      const response = await fetch(`${baseUrl}${path}`, {
         method,
         headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: token } : {}),
         },
         body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await response.text();
      return { status: response.status, data: text ? JSON.parse(text) : null };
   };
   const signIn = async (collection: string, { email, password }: typeof STAFF) =>
      (
         await call('POST', `/api/collections/${collection}/auth-with-password`, {
            identity: email,
            password,
         })
      ).data?.token as string;

   try {
      execFileSync(POCKETBASE, ['migrate', 'up', ...args], { env });
      // Without a superuser, `serve` opens the superuser installer in the browser.
      execFileSync(
         POCKETBASE,
         ['superuser', 'upsert', SUPERUSER.email, SUPERUSER.password, ...args],
         { env },
      );
      server = spawn(POCKETBASE, ['serve', '--http', `127.0.0.1:${port}`, ...args], {
         env,
         stdio: 'ignore',
      });
      for (let attempt = 0; attempt < 50; attempt += 1) {
         const healthy = await fetch(`${baseUrl}/api/health`).then(
            (response) => response.ok,
            () => false,
         );
         if (healthy) {
            break;
         }
         await new Promise((resolve) => setTimeout(resolve, 100));
      }
      return {
         call,
         superToken: await signIn('_superusers', SUPERUSER),
         staffToken: await signIn('users', STAFF),
         stop,
      };
   } catch (error) {
      stop();
      throw error;
   }
};

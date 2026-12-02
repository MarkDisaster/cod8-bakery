import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

// Extends the app's own Vite config so its tests resolve the `@/` alias against that app.
const appUnitProject = (app: string) => ({
   extends: `./apps/${app}/vite.config.mts`,
   root: `./apps/${app}`,
   test: {
      name: `unit-${app}`,
      include: ['src/**/*.test.{ts,tsx}'],
      environment: 'node' as const,
   },
});

export default defineConfig({
   test: {
      projects: [
         appUnitProject('admin'),
         appUnitProject('pre-order'),
         {
            plugins: [preact()],
            test: {
               name: 'unit',
               include: ['packages/**/*.test.{ts,tsx}', 'tests/**/*.test.{js,mjs,ts}'],
               exclude: ['**/node_modules/**', 'tests/integration/**'],
               environment: 'node',
            },
         },
         {
            // Each file starts a real PocketBase: one file at a time, longer timeouts.
            test: {
               name: 'integration',
               include: ['tests/integration/**/*.test.{js,mjs,ts}'],
               environment: 'node',
               fileParallelism: false,
               testTimeout: 30_000,
               hookTimeout: 60_000,
            },
         },
      ],
   },
});

import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

// PocketBase serves the built admin from its public dir; the output is not tracked (`.gitignore`).
const OUT_DIR = '../../pocketbase/pb_public/admin';

export default defineConfig({
   plugins: [preact()],
   // PocketBase serves the admin under /admin/ and answers extensionless paths (/admin/pickup…)
   // with index.html (pocketbase/pb_hooks/static.pb.js), so asset URLs must be absolute.
   base: '/admin/',
   resolve: {
      // Root-relative: Vite resolves `/src` against the app root (this directory).
      alias: { '@': '/src' },
   },
   build: {
      outDir: OUT_DIR,
      // The output dir is outside the app root, where Vite does not empty it on its own.
      emptyOutDir: true,
   },
   server: {
      port: 5173,
      // The API runs on the local PocketBase (`./pocketbase serve`, default port 8090).
      proxy: { '/api': 'http://127.0.0.1:8090' },
   },
});

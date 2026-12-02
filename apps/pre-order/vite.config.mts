import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

// Stable file names: the website's HTML references them directly. Preact is bundled in: the
// page owns no import map and must not get one.
export default defineConfig({
   plugins: [preact()],
   resolve: {
      alias: { '@': '/src' },
   },
   build: {
      outDir: '../../pocketbase/pb_public/pre-order',
      emptyOutDir: true,
      lib: {
         entry: 'src/main.ts',
         formats: ['es'],
         fileName: () => 'pre-order.js',
         cssFileName: 'pre-order',
      },
      // Library mode leaves the code unminified by default (Vite 8 / Rolldown); customers load
      // it on mobile data.
      rolldownOptions: { output: { minify: true } },
   },
   server: {
      port: 5174,
      proxy: { '/api': 'http://127.0.0.1:8090' },
   },
});

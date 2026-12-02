/// <reference types="vite/client" />

// `interface`: Vite's typing of `import.meta.env` is extended by declaration merging.
interface ImportMetaEnv {
   /** PocketBase URL for `vite dev`; see `src/api/pocketbase.ts`. */
   readonly VITE_POCKETBASE_URL?: string;
}

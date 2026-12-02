import PocketBase from 'pocketbase';

/**
 * The staff session is the client's `authStore`, persisted in localStorage by the SDK. The API is
 * on the same origin (in `vite dev` through the proxy); `VITE_POCKETBASE_URL` bypasses that.
 */
export const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL || location.origin);

// The SDK cancels a pending request when another one with the same method and path starts. The
// pickup screen refetches on realtime events and the offer screen loads in parallel, so an
// older request must finish instead of failing as "aborted".
pb.autoCancellation(false);

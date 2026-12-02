import { ApiError } from '@lembas/shared/api/apiError';
import { ClientResponseError } from 'pocketbase';

import { API_TIMEOUT_MS, toApiError } from '@/api/apiClient';
import { pb } from '@/api/pocketbase';

const INVALID_CREDENTIALS = 'Špatný e-mail nebo heslo.';

const TOO_MANY_REQUESTS = 429;

const isServerUnavailable = (error: unknown) =>
   error instanceof ClientResponseError &&
   (error.status === 0 || error.status === TOO_MANY_REQUESTS || error.status >= 500);

export const authApi = {
   /** PocketBase answers wrong credentials with 400; every other failure keeps its own message. */
   login: async (email: string, password: string) => {
      try {
         return await pb.collection('users').authWithPassword(email, password, {
            signal: AbortSignal.timeout(API_TIMEOUT_MS),
         });
      } catch (error) {
         if (error instanceof ClientResponseError && error.status === 400) {
            throw new ApiError(INVALID_CREDENTIALS);
         }
         throw toApiError(error);
      }
   },

   /**
    * Extends the stored session on start (a token lasts 5 days). A session the server rejects is
    * cleared; when the server cannot answer (offline, 429, 5xx), it is kept.
    */
   refreshSession: async () => {
      if (!pb.authStore.isValid) {
         pb.authStore.clear();
         return;
      }
      try {
         await pb.collection('users').authRefresh({ signal: AbortSignal.timeout(API_TIMEOUT_MS) });
      } catch (error) {
         if (!isServerUnavailable(error)) {
            pb.authStore.clear();
         }
      }
   },
};

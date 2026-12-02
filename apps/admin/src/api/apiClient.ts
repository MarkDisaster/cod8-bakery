import { ApiError, GENERIC_ERROR_MESSAGE, toFieldErrors } from '@lembas/shared/api/apiError';
import type { SendOptions } from 'pocketbase';
import { ClientResponseError } from 'pocketbase';

import { pb } from '@/api/pocketbase';

export const API_TIMEOUT_MS = 15_000;

const isTimeout = (error: unknown) =>
   error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError');

export const toApiError = (error: unknown): ApiError => {
   if (!(error instanceof ClientResponseError)) {
      return new ApiError(GENERIC_ERROR_MESSAGE);
   }
   if (error.status === 401) {
      // Clearing the session switches the app to the login screen (App listens to the store).
      pb.authStore.clear();
      return new ApiError('Přihlášení vypršelo.');
   }
   // Status 0: no response at all (offline, timeout).
   if (error.status === 0) {
      return new ApiError(
         isTimeout(error.originalError) ? 'Server neodpovídá.' : GENERIC_ERROR_MESSAGE,
      );
   }
   const { message, data }: { message?: unknown; data?: unknown } = error.response;
   return new ApiError(
      typeof message === 'string' && message ? message : GENERIC_ERROR_MESSAGE,
      toFieldErrors(data),
      error.status,
   );
};

export const request = async <T>(send: (options: SendOptions) => Promise<T>): Promise<T> => {
   try {
      return await send({ signal: AbortSignal.timeout(API_TIMEOUT_MS) });
   } catch (error) {
      throw toApiError(error);
   }
};

/** A caller's `signal` is combined with the timeout, so either one aborts the request. */
export const bakery = <T>(path: string, { signal, ...options }: SendOptions = {}) =>
   request((defaults) =>
      pb.send<T>(`/api/bakery${path}`, {
         ...defaults,
         ...options,
         signal:
            signal && defaults.signal
               ? AbortSignal.any([signal, defaults.signal])
               : defaults.signal,
      }),
   );

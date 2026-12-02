import { ApiError, GENERIC_ERROR_MESSAGE, toFieldErrors } from '@lembas/shared/api/apiError';
import type { Availability, OrderRequest, PlacedOrder } from '@lembas/shared/api/types';
import { isObject } from '@lembas/shared/utils/isObject';

import type { SaleDays } from '@/api/types';

// A request that hangs must not leave the customer staring at "Odesílám…" forever.
const API_TIMEOUT_MS = 10_000;

const TIMEOUT_ERROR_MESSAGE = 'Server neodpovídá. Zkuste to prosím za chvíli znovu.';

type ErrorBody = {
   message?: unknown;
   data?: unknown;
};

export const createApi = (baseUrl: string) => {
   // The server's JSON is trusted to match the route's documented shape (`public.pb.js`).
   const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
      // One controller for the timeout and the caller's abort: `AbortSignal.any` would do the
      // same, but Safari has it only since 17.4.
      const controller = new AbortController();
      const abort = () => controller.abort();
      const timer = setTimeout(abort, API_TIMEOUT_MS);
      const callerSignal = init.signal;
      if (callerSignal?.aborted) {
         abort();
      }
      callerSignal?.addEventListener('abort', abort);
      try {
         const response = await fetch(`${baseUrl}/api/bakery${path}`, {
            ...init,
            headers: { 'Content-Type': 'application/json', ...init.headers },
            signal: controller.signal,
         });
         const body: unknown = await response.json().catch(() => ({}));
         if (!response.ok) {
            const { message, data }: ErrorBody = isObject(body) ? body : {};
            throw new ApiError(
               typeof message === 'string' && message ? message : GENERIC_ERROR_MESSAGE,
               toFieldErrors(data),
               response.status,
            );
         }
         return body as T;
      } catch (error) {
         // An abort by the caller is not an error to show; the caller handles it.
         if (error instanceof ApiError || callerSignal?.aborted) {
            throw error;
         }
         throw new ApiError(
            error instanceof DOMException && error.name === 'AbortError'
               ? TIMEOUT_ERROR_MESSAGE
               : GENERIC_ERROR_MESSAGE,
         );
      } finally {
         clearTimeout(timer);
         callerSignal?.removeEventListener('abort', abort);
      }
   };

   return {
      getDays: () => request<SaleDays>('/days'),
      getAvailability: (date: string, signal?: AbortSignal) =>
         request<Availability>(`/availability?date=${encodeURIComponent(date)}`, { signal }),
      placeOrder: (order: OrderRequest) =>
         request<PlacedOrder>('/orders', { method: 'POST', body: JSON.stringify(order) }),
   };
};

export type Api = ReturnType<typeof createApi>;

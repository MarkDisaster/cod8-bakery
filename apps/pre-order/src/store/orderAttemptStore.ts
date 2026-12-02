import type { OrderAttempt } from '@lembas/shared/orders/orderAttempt';
import { isObject } from '@lembas/shared/utils/isObject';

const STORAGE_KEY = 'pre-order:attempt';

export type AttemptStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The tab's `sessionStorage`; null where the browser blocks site data and reading it throws. */
export const findSessionStorage = (): AttemptStorage | null => {
   try {
      return sessionStorage;
   } catch {
      return null;
   }
};

const readStored = (storage: AttemptStorage | null): OrderAttempt | null => {
   try {
      const value: unknown = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null');
      if (
         isObject(value) &&
         typeof value.content === 'string' &&
         typeof value.clientKey === 'string'
      ) {
         return { content: value.content, clientKey: value.clientKey };
      }
   } catch {
      // Unavailable storage or a damaged value: act as if nothing was sent.
   }
   return null;
};

/**
 * Kept for the tab's session: a customer who reloads the page after a timeout and sends the
 * same order again must not order twice. Without storage the attempt lives in memory only.
 */
export const createOrderAttemptStore = (storage: AttemptStorage | null) => {
   let attempt = readStored(storage);

   return {
      get: () => attempt,
      set: (next: OrderAttempt) => {
         attempt = next;
         try {
            storage?.setItem(STORAGE_KEY, JSON.stringify(next));
         } catch {
            // Unavailable storage: the attempt is still kept in memory.
         }
      },
      clear: () => {
         attempt = null;
         try {
            storage?.removeItem(STORAGE_KEY);
         } catch {
            // Unavailable storage: nothing was stored.
         }
      },
   };
};

export type OrderAttemptStore = ReturnType<typeof createOrderAttemptStore>;

import { ApiError, GENERIC_ERROR_MESSAGE } from '@lembas/shared/api/apiError';
import type { PlacedOrder } from '@lembas/shared/api/types';
import { nextOrderAttempt } from '@lembas/shared/orders/orderAttempt';
import { batch } from '@preact/signals';

import type { Api } from '@/api/apiClient';
import type { AppState } from '@/store/appStore';
import { reconcileCart } from '@/store/appStore';
import type { OrderAttemptStore } from '@/store/orderAttemptStore';
import type { CustomerDetails } from '@/store/types';
import { errorMessage } from '@/utils/errors';
import { fingerprintOf } from '@/utils/fingerprint';

// `POST /api/bakery/orders` answers 422 when the idempotency key already belongs to an order
// with different content (`public.pb.js`).
const KEY_CONFLICT_STATUS = 422;

/**
 * Whether the server answered and refused the order, so nothing was created. Without an answer
 * (offline, timeout) or with a 5xx — which a proxy also sends when the server behind it took too
 * long — the order may exist.
 */
const wasRefused = (error: ApiError) =>
   error.status !== null && error.status >= 400 && error.status < 500;

export const createOrderActions = (api: Api, state: AppState, attempts: OrderAttemptStore) => {
   // Only the latest availability request may update the state; a newer one aborts the previous.
   let availabilityRequest: AbortController | null = null;

   /** When a load fails, the offer loaded before stays — the cart is built on it. */
   const refreshAvailability = async () => {
      const date = state.selectedDate.value;
      if (!date) {
         return;
      }
      availabilityRequest?.abort();
      const request = new AbortController();
      availabilityRequest = request;
      try {
         const availability = await api.getAvailability(date, request.signal);
         if (request.signal.aborted) {
            return;
         }
         const cart = reconcileCart(state.cart.value, availability);
         batch(() => {
            state.availability.value = availability;
            state.cart.value = cart;
            state.error.value = '';
         });
      } catch (error) {
         if (request.signal.aborted) {
            return;
         }
         state.error.value = errorMessage(error);
      }
   };

   /** Another day starts with an empty cart; the selected day again only reloads its offer. */
   const selectDate = async (date: string) => {
      if (state.selectedDate.value !== date) {
         batch(() => {
            state.selectedDate.value = date;
            state.cart.value = {};
            state.availability.value = null;
            state.error.value = '';
         });
      }
      await refreshAvailability();
   };

   const changeQuantity = (productId: string, delta: 1 | -1) => {
      const cart = state.cart.value;
      const product = state.availability.value?.products.find(
         (candidate) => candidate.productId === productId,
      );
      const quantity = Math.max(
         0,
         Math.min(product?.remaining ?? 0, (cart[productId] ?? 0) + delta),
      );
      const { [productId]: _removed, ...rest } = cart;
      state.cart.value = quantity > 0 ? { ...rest, [productId]: quantity } : rest;
   };

   const openCheckout = () => {
      if (state.selectedDate.value && state.cartLines.value.length > 0) {
         state.checkout.value = { stage: 'form' };
      }
   };

   const closeCheckout = () => {
      state.checkout.value = null;
   };

   /**
    * Throws an ApiError on failure. A failure that leaves the outcome unknown must not touch the
    * cart: the retry has to be the same order to carry the same idempotency key, and fresh
    * stock, already lowered by the order itself, would shrink it into a different one.
    */
   const placeOrder = async (details: CustomerDetails) => {
      const date = state.selectedDate.value;
      if (!date) {
         throw new ApiError(GENERIC_ERROR_MESSAGE);
      }
      const lines = state.cartLines.value;
      const pickupWindows = state.availability.value?.pickupWindows ?? [];
      const request = {
         ...details,
         date,
         lines: lines.map(({ product, quantity }) => ({ productId: product.productId, quantity })),
      };
      let order: PlacedOrder;
      try {
         // Kept by fingerprint: the attempt is stored in the browser, the order itself holds
         // the customer's name and phone.
         const attempt = nextOrderAttempt(await fingerprintOf(request), attempts.get());
         attempts.set(attempt);
         order = await api.placeOrder({ ...request, clientKey: attempt.clientKey });
      } catch (error) {
         const failure = error instanceof ApiError ? error : new ApiError(GENERIC_ERROR_MESSAGE);
         if (failure.status === KEY_CONFLICT_STATUS) {
            attempts.clear();
         }
         if (wasRefused(failure)) {
            // Not awaited: the form shows the refusal at once.
            void refreshAvailability();
         }
         throw failure;
      }
      attempts.clear();
      batch(() => {
         state.cart.value = {};
         state.checkout.value = { stage: 'done', order, lines, pickupWindows };
      });
      void refreshAvailability();
   };

   /**
    * When the order server is unreachable the status turns 'unavailable', so the website stays
    * a plain price list.
    */
   const start = async () => {
      try {
         const { days, retentionDays } = await api.getDays();
         batch(() => {
            state.status.value = 'ready';
            state.days.value = days;
            state.retentionDays.value = retentionDays;
         });
         const initial = days.find((day) => day.isOpen) ?? days[0];
         if (initial) {
            await selectDate(initial.date);
         }
      } catch {
         state.status.value = 'unavailable';
      }
   };

   return {
      start,
      selectDate,
      refreshAvailability,
      changeQuantity,
      openCheckout,
      closeCheckout,
      placeOrder,
   };
};

export type OrderActions = ReturnType<typeof createOrderActions>;

import type { Availability } from '@lembas/shared/api/types';
import { computed, signal } from '@preact/signals';

import type { SaleDay } from '@/api/types';
import type { Cart, CartLine, Checkout, Status } from '@/store/types';

export const createAppState = () => {
   const status = signal<Status>('loading');
   const days = signal<SaleDay[]>([]);
   const selectedDate = signal<string | null>(null);
   const availability = signal<Availability | null>(null);
   const cart = signal<Cart>({});
   const retentionDays = signal<number | undefined>(undefined);
   const error = signal('');
   const checkout = signal<Checkout>(null);
   const cartLines = computed(() => selectCartLines(availability.value, cart.value));

   return {
      status,
      days,
      retentionDays,
      selectedDate,
      availability,
      cart,
      error,
      checkout,
      cartLines,
   };
};

export type AppState = ReturnType<typeof createAppState>;

export const selectCartLines = (availability: Availability | null, cart: Cart): CartLine[] =>
   (availability?.products ?? []).flatMap((product) => {
      const quantity = cart[product.productId] ?? 0;
      return quantity > 0 ? [{ product, quantity }] : [];
   });

export const sumLines = (lines: CartLine[]) =>
   lines.reduce((sum, line) => sum + line.quantity * line.product.price, 0);

/** Called after every availability refresh: other customers order in the meantime. */
export const reconcileCart = (cart: Cart, availability: Availability): Cart =>
   Object.fromEntries(
      availability.products.flatMap((product) => {
         const quantity = Math.min(cart[product.productId] ?? 0, product.remaining);
         return quantity > 0 ? [[product.productId, quantity]] : [];
      }),
   );

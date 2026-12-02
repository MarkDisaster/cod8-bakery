import type { OrderableProduct, PickupWindow, PlacedOrder } from '@lembas/shared/api/types';

export type CartLine = {
   product: OrderableProduct;
   quantity: number;
};

export type Cart = Record<string, number>;

export type CheckoutDone = {
   stage: 'done';
   order: PlacedOrder;
   lines: CartLine[];
   pickupWindows: PickupWindow[];
};

export type Checkout = null | { stage: 'form' } | CheckoutDone;

export type Status = 'loading' | 'ready' | 'unavailable';

/** `website` is the honeypot field. */
export type CustomerDetails = {
   customerName: string;
   phone: string;
   email: string;
   note: string;
   pickupWindow: string;
   website: string;
};

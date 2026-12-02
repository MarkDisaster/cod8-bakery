import type { OrderableProduct } from '@lembas/shared/api/types';

import type { DayProduct, NewOrder } from '@/api/types';
import { OTHER_CATEGORY } from '@/constants/categories';

export type OrderProduct = OrderableProduct & { category: string };

export type CategoryGroup = {
   name: string;
   products: OrderProduct[];
};

/** Pieces in the order per productId. */
export type Cart = Readonly<Record<string, number>>;

export type CartLine = {
   product: OrderProduct;
   quantity: number;
};

/**
 * The availability endpoint has no category, the staff day does: joins them by productId.
 * A product missing from the day (should not happen) falls into „Ostatní“.
 */
export const withCategories = (
   products: OrderableProduct[],
   dayProducts: DayProduct[],
): OrderProduct[] => {
   const categoryById = new Map(
      dayProducts.map((product) => [product.productId, product.category]),
   );
   return products.map((product) => ({
      ...product,
      category: categoryById.get(product.productId) || OTHER_CATEGORY,
   }));
};

/** Groups in the order their first product appears (the website's order); „Ostatní“ last. */
export const groupByCategory = (products: OrderProduct[]): CategoryGroup[] => {
   const groups = new Map<string, OrderProduct[]>();
   for (const product of products) {
      groups.set(product.category, [...(groups.get(product.category) ?? []), product]);
   }
   return [...groups]
      .map(([name, items]) => ({ name, products: items }))
      .sort((a, b) => Number(a.name === OTHER_CATEGORY) - Number(b.name === OTHER_CATEGORY));
};

export const piecesLeftToAdd = (product: OrderableProduct, cart: Cart) =>
   Math.max(0, product.remaining - (cart[product.productId] ?? 0));

/** Sets a product's pieces, kept within 0…remaining; 0 removes the line. */
export const setPieces = (cart: Cart, product: OrderableProduct, quantity: number): Cart => {
   const { [product.productId]: _previous, ...rest } = cart;
   const pieces = Math.min(Math.max(0, Math.floor(quantity) || 0), product.remaining);
   return pieces > 0 ? { ...rest, [product.productId]: pieces } : rest;
};

/**
 * The pieces a typed quantity stands for, never more than the day has left; null while the
 * field holds no positive number (empty, "0", letters), which leaves the order as it is.
 */
export const piecesFromText = (text: string, remaining: number): number | null => {
   const typed = Number.parseInt(text, 10);
   return typed > 0 ? Math.min(typed, remaining) : null;
};

/**
 * The cart after the day's stock was read again: no product holds more than is left now, and
 * what is gone leaves the order.
 */
export const withinStock = (cart: Cart, products: OrderableProduct[]): Cart =>
   products.reduce<Cart>((kept, product) => {
      const pieces = Math.min(cart[product.productId] ?? 0, product.remaining);
      return pieces > 0 ? { ...kept, [product.productId]: pieces } : kept;
   }, {});

/** The order's lines in the products' order, so the same cart always serializes the same. */
export const cartLines = (products: OrderProduct[], cart: Cart): CartLine[] =>
   products.flatMap((product) => {
      const quantity = cart[product.productId] ?? 0;
      return quantity > 0 ? [{ product, quantity }] : [];
   });

export const linesTotal = (lines: CartLine[]) =>
   lines.reduce((sum, line) => sum + line.quantity * line.product.price, 0);

export const linesPieces = (lines: CartLine[]) =>
   lines.reduce((sum, line) => sum + line.quantity, 0);

export type Customer = {
   pickupWindow: string;
   customerName: string;
   phone: string;
   note: string;
};

export const emptyCustomer = (pickupWindows: readonly { id: string }[]): Customer => ({
   pickupWindow: pickupWindows[0]?.id ?? '',
   customerName: '',
   phone: '',
   note: '',
});

export const orderRequest = (
   date: string,
   customer: Customer,
   lines: CartLine[],
): Omit<NewOrder, 'clientKey'> => ({
   date,
   pickupWindow: customer.pickupWindow,
   customerName: customer.customerName,
   phone: customer.phone,
   note: customer.note,
   lines: lines.map(({ product, quantity }) => ({ productId: product.productId, quantity })),
});

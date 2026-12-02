import type { PickupOrder } from '@/api/types';

/** Waiting orders first, then by pickup window, then by name. */
export const byStatusWindowName = (a: PickupOrder, b: PickupOrder) =>
   Number(a.status !== 'pending') - Number(b.status !== 'pending') ||
   a.pickupWindow.localeCompare(b.pickupWindow) ||
   a.customerName.localeCompare(b.customerName, 'cs');

export const orderTotal = (order: PickupOrder) =>
   order.items.reduce((sum, item) => sum + item.quantity * item.price, 0);

/**
 * Lower-cased and without diacritics, so "novakova" typed on the tablet's keyboard finds
 * "Nováková".
 */
export const normalizeSearchText = (text: string) =>
   text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLocaleLowerCase('cs')
      .trim();

/** "315", "315 kc", "315,-" → 315; anything else → null. */
const parseAmount = (query: string) => {
   const digits = query.replace(/\s|kc|,-$/g, '');
   return /^\d+$/.test(digits) ? Number(digits) : null;
};

const phoneDigits = (query: string) => query.replace(/[\s\-()./]/g, '');

/**
 * `query` is the search text after `normalizeSearchText`. A whole amount matches the order
 * total exactly, so "315" finds the 315 Kč order even when the customer gave a different name.
 */
export const matchesQuery = (order: PickupOrder, query: string) => {
   if (!query) {
      return true;
   }
   const digits = phoneDigits(query);
   return (
      normalizeSearchText(order.customerName).includes(query) ||
      (digits !== '' && order.phone.includes(digits)) ||
      order.number.includes(query) ||
      parseAmount(query) === orderTotal(order)
   );
};

/** `windowId` null shows the whole day. */
export const visibleOrders = (orders: PickupOrder[], windowId: string | null, query: string) => {
   const normalizedQuery = normalizeSearchText(query);
   return orders
      .filter((order) => windowId === null || order.pickupWindow === windowId)
      .filter((order) => matchesQuery(order, normalizedQuery))
      .sort(byStatusWindowName);
};

/** A pickup window as staff read it: "7–9 h". */
export const pickupTime = (windowLabel: string) => `${windowLabel} h`;

export const countPending = (orders: PickupOrder[]) =>
   orders.filter((order) => order.status === 'pending').length;

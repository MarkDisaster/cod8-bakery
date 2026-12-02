// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />
/**
 * Placing an order — the one write path that must never oversell.
 *
 *    capacity   checked and written in one transaction (SQLite serialises writers, so two
 *               customers cannot both take the last loaf)
 *    idempotent the same `clientKey` returns the already created order instead of a duplicate;
 *               the same key with different content is refused
 *    spam guard a phone number may hold only a few active orders per day
 *    price      each line keeps the price it was ordered for, whatever the POS changes later
 *
 * A day that follows the default day has no sale day yet: the order that passes every check
 * creates it in the same transaction. A refused order must create nothing, so the day keeps
 * following the default.
 *
 * The confirmation e-mail is sent after the transaction has committed: an SMTP round trip
 * must not hold SQLite's write lock, and a mail failure must not roll the order back.
 * A replayed key sends nothing.
 */

const { findRecords } = require('../data/records.js');
const {
   validateOrderInput,
   isSameOrder,
   isIsoDate,
   formatOrderNumber,
} = require('../domain/orders.js');
const {
   getDayStatus,
   computeAvailability,
   findCapacityProblems,
} = require('../domain/capacity.js');
const { PICKUP_WINDOWS, pickupWindowsFor } = require('../domain/pickup-windows.js');
const { hoursOn } = require('../domain/opening-hours.js');
const { getProductsById, displayName } = require('../data/catalog.js');
const {
   listOrderedPieces,
   sumByProduct,
   findOrderByClientKey,
   nextOrderSequence,
   toOrderContent,
   countActiveOrdersForPhone,
} = require('../data/orders.js');
const { pragueIsoDate } = require('../domain/prague-time.js');
const { CS } = require('../i18n/cs.js');
const { getDayPlan, createSaleDay } = require('./day-plan.js');
const { getOpeningHours, shopHoursOn } = require('./opening-hours.js');
const { sendOrderConfirmation } = require('./order-confirmation.js');

/** More than this per phone and day is unusual for a small bakery — ask for a call instead. */
const MAX_ACTIVE_ORDERS_PER_PHONE_PER_DAY = 3;

/**
 * @typedef {{ id: string, number: string, date: string, pickupWindow: string, customerName: string, total: number }} PlacedOrder
 * @typedef {import('../domain/orders.js').OrderInvalid} OrderInvalid
 * @typedef {{ ok: true, order: PlacedOrder, created: boolean }
 *    | OrderInvalid
 *    | { ok: false, conflict: true, errors: string[] }} PlaceOrderResult
 */

/**
 * @param {core.Record} order
 * @param {string} isoDate
 * @param {number} total
 * @returns {PlacedOrder}
 */
const toPlacedOrder = (order, isoDate, total) => ({
   id: order.id,
   number: order.getString('number'),
   date: isoDate,
   pickupWindow: order.getString('pickup_window'),
   customerName: order.getString('customer_name'),
   total,
});

/**
 * @param {CoreApp} app
 * @param {core.Record} order
 */
const orderTotal = (app, order) =>
   findRecords(app, 'order_items', 'order = {:order}', '', 0, 0, { order: order.id }).reduce(
      (sum, item) => sum + item.getInt('quantity') * item.getFloat('unit_price'),
      0,
   );

/**
 * @param {CoreApp} app
 * @param {unknown} rawInput request body
 * @param {{ isStaff: boolean, now: Date }} context
 * @returns {PlaceOrderResult}
 */
const placeOrder = (app, rawInput, { isStaff, now }) => {
   // The window must be one the day offers; without a readable date every window passes here
   // and the date itself is reported.
   const requestedDate = /** @type {{ date?: unknown } | null} */ (rawInput)?.date;
   const offeredWindows = isIsoDate(requestedDate)
      ? pickupWindowsFor(hoursOn(getOpeningHours(app), requestedDate))
      : PICKUP_WINDOWS;
   const validation = validateOrderInput(rawInput, {
      isPickupWindowId: (id) => offeredWindows.some((window) => window.id === id),
   });
   if (!validation.ok) {
      return validation;
   }
   const input = validation.value;

   /** @type {PlaceOrderResult | null} */
   let result = null;
   /** @type {import('./order-confirmation.js').OrderConfirmation | null} */
   let confirmation = null;
   app.runInTransaction((tx) => {
      const productsById = getProductsById(tx);

      const existing = findOrderByClientKey(tx, input.clientKey);
      if (existing) {
         const stored = toOrderContent(tx, existing);
         result = isSameOrder(stored, input)
            ? {
                 ok: true,
                 created: false,
                 order: toPlacedOrder(existing, stored.date, orderTotal(tx, existing)),
              }
            : { ok: false, conflict: true, errors: [CS.order.keyReused] };
         return;
      }

      const openingHours = getOpeningHours(tx);
      const plan = getDayPlan(tx, input.date, {
         today: pragueIsoDate(now),
         isStaff,
         openingHours,
      });
      const status = getDayStatus(plan.day, now, {
         isStaff,
         ...shopHoursOn(openingHours, input.date),
      });
      if (!status.open || !plan.day) {
         result = {
            ok: false,
            fieldErrors: {},
            errors: [status.open ? CS.day.notOpen : status.reason],
         };
         return;
      }

      // A day still following the default has no orders yet.
      if (
         !isStaff &&
         plan.record &&
         countActiveOrdersForPhone(tx, plan.record.id, input.phone) >=
            MAX_ACTIVE_ORDERS_PER_PHONE_PER_DAY
      ) {
         result = { ok: false, fieldErrors: {}, errors: [CS.order.tooManyForPhone] };
         return;
      }

      // Inactive products (hidden from the website or gone from the POS) cannot be ordered.
      const quotas = plan.quotas.filter((quota) => productsById.get(quota.productId)?.isActive);
      const availability = computeAvailability(
         quotas,
         plan.record ? sumByProduct(listOrderedPieces(tx, plan.record.id)) : new Map(),
      );
      const problems = findCapacityProblems(input.lines, availability, (id) =>
         displayName(productsById.get(id)),
      );
      if (problems.length > 0) {
         result = { ok: false, fieldErrors: {}, errors: problems };
         return;
      }

      const dayRecord =
         plan.record ??
         createSaleDay(
            tx,
            input.date,
            plan.day,
            plan.quotas.filter((quota) => productsById.has(quota.productId)),
         );

      const order = new Record(tx.findCollectionByNameOrId('orders'));
      order.set('sale_day', dayRecord.id);
      order.set('number', formatOrderNumber(input.date, nextOrderSequence(tx, dayRecord.id)));
      order.set('customer_name', input.customerName);
      order.set('phone', input.phone);
      order.set('email', input.email);
      order.set('note', input.note);
      order.set('pickup_window', input.pickupWindow);
      order.set('status', 'pending');
      order.set('source', isStaff ? 'phone' : 'web');
      order.set('client_key', input.clientKey);
      tx.save(order);

      const itemsCollection = tx.findCollectionByNameOrId('order_items');
      let total = 0;
      /** @type {import('../domain/order-email.js').OrderEmailLine[]} */
      const emailLines = [];
      for (const line of input.lines) {
         const item = new Record(itemsCollection);
         item.set('order', order.id);
         item.set('product', line.productId);
         const product = productsById.get(line.productId);
         const price = product?.price ?? 0;
         item.set('quantity', line.quantity);
         item.set('unit_price', price);
         tx.save(item);
         total += line.quantity * price;
         emailLines.push({ name: displayName(product), quantity: line.quantity, price });
      }

      if (input.email) {
         confirmation = {
            email: input.email,
            number: order.getString('number'),
            date: input.date,
            pickupWindowLabel:
               PICKUP_WINDOWS.find((window) => window.id === input.pickupWindow)?.label ??
               input.pickupWindow,
            customerName: input.customerName,
            note: input.note,
            lines: emailLines,
            total,
         };
      }

      result = { ok: true, created: true, order: toPlacedOrder(order, input.date, total) };
   });

   if (confirmation) {
      sendOrderConfirmation(app, confirmation);
   }
   // TypeScript does not follow assignments made inside a callback, hence the guard.
   if (!result) {
      throw new Error('placeOrder: the transaction ended without a result');
   }
   return result;
};

module.exports = { placeOrder };

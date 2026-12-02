// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />
/**
 * A cancelled order does not count towards the day's quota, so reinstating it takes pieces
 * again: capacity is re-checked and the status written in one transaction. Only the quota
 * matters here, not the order deadline or closing time — staff may record orders after both.
 */

const { findRecords } = require('../data/records.js');
const { computeAvailability, findCapacityProblems } = require('../domain/capacity.js');
const { getProductsById, displayName } = require('../data/catalog.js');
const { listQuotas } = require('../data/sale-days.js');
const { listOrderedPieces, sumByProduct } = require('../data/orders.js');
const { CS } = require('../i18n/cs.js');

/** @typedef {'pending' | 'picked_up' | 'cancelled'} OrderStatus */

/** @type {readonly OrderStatus[]} */
const ORDER_STATUSES = Object.freeze(['pending', 'picked_up', 'cancelled']);

/**
 * @param {unknown} value
 * @returns {value is OrderStatus}
 */
const isOrderStatus = (value) => ORDER_STATUSES.some((status) => status === value);

/**
 * @typedef {{ ok: true, id: string, status: OrderStatus }
 *    | { ok: false, notFound: true }
 *    | { ok: false, errors: string[] }} SetOrderStatusResult
 */

/**
 * @param {CoreApp} app
 * @param {string} orderId
 * @param {unknown} status requested status (request body)
 * @returns {SetOrderStatusResult}
 */
const setOrderStatus = (app, orderId, status) => {
   if (!isOrderStatus(status)) {
      return { ok: false, errors: [CS.staff.invalidOrderStatus] };
   }

   /** @type {SetOrderStatusResult | null} */
   let result = null;
   app.runInTransaction((tx) => {
      const order = findRecords(tx, 'orders', 'id = {:id}', '', 1, 0, { id: orderId })[0];
      if (!order) {
         result = { ok: false, notFound: true };
         return;
      }

      if (order.getString('status') === 'cancelled' && status !== 'cancelled') {
         const saleDayId = order.getString('sale_day');
         const lines = findRecords(tx, 'order_items', 'order = {:order}', '', 0, 0, {
            order: order.id,
         }).map((item) => ({
            productId: item.getString('product'),
            quantity: item.getInt('quantity'),
         }));
         // This order is still cancelled, so it is not among the ordered pieces.
         const availability = computeAvailability(
            listQuotas(tx, saleDayId),
            sumByProduct(listOrderedPieces(tx, saleDayId)),
         );
         const productsById = getProductsById(tx);
         const problems = findCapacityProblems(lines, availability, (id) =>
            displayName(productsById.get(id)),
         );
         if (problems.length > 0) {
            result = { ok: false, errors: [CS.staff.cannotReinstate, ...problems] };
            return;
         }
      }

      order.set('status', status);
      tx.save(order);
      result = { ok: true, id: order.id, status };
   });

   // TypeScript does not follow assignments made inside a callback, hence the guard.
   if (!result) {
      throw new Error('setOrderStatus: the transaction ended without a result');
   }
   return result;
};

module.exports = { ORDER_STATUSES, isOrderStatus, setOrderStatus };

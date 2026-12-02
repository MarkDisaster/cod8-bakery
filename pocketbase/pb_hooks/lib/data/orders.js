// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />

const { findRecords } = require('./records.js');
const { parseOrderSequence } = require('../domain/orders.js');

/** Cancelled orders do not consume capacity and do not appear on the production sheet. */
const COUNTS_TOWARDS_CAPACITY = "order.status != 'cancelled'";

/**
 * @typedef {{ productId: string, pickupWindow: string, quantity: number }} OrderedPieces
 * @typedef {{
 *    id: string, number: string, customerName: string, phone: string, note: string,
 *    pickupWindow: string, status: string, source: string,
 *    items: Array<{ productId: string, quantity: number, price: number }>,
 * }} OrderWithItems `price` is the price a piece was ordered for
 */

/**
 * Two queries joined in memory — a day has tens of orders, not thousands, and this
 * avoids one extra query per order item.
 *
 * @param {CoreApp} app
 * @param {string} saleDayId
 * @returns {OrderedPieces[]}
 */
const listOrderedPieces = (app, saleDayId) => {
   const params = { day: saleDayId };
   const windowByOrder = new Map(
      findRecords(
         app,
         'orders',
         "sale_day = {:day} && status != 'cancelled'",
         '',
         0,
         0,
         params,
      ).map((order) => [order.id, order.getString('pickup_window')]),
   );
   return findRecords(
      app,
      'order_items',
      `order.sale_day = {:day} && ${COUNTS_TOWARDS_CAPACITY}`,
      '',
      0,
      0,
      params,
   ).map((item) => ({
      productId: item.getString('product'),
      pickupWindow: windowByOrder.get(item.getString('order')) ?? '',
      quantity: item.getInt('quantity'),
   }));
};

/**
 * @param {OrderedPieces[]} pieces
 * @returns {Map<string, number>} productId → pieces
 */
const sumByProduct = (pieces) => {
   /** @type {Map<string, number>} */
   const totals = new Map();
   for (const { productId, quantity } of pieces) {
      totals.set(productId, (totals.get(productId) ?? 0) + quantity);
   }
   return totals;
};

/**
 * @param {OrderedPieces[]} pieces
 * @returns {Map<string, Map<string, number>>} productId → pickup window → pieces
 */
const sumByProductAndWindow = (pieces) => {
   /** @type {Map<string, Map<string, number>>} */
   const totals = new Map();
   for (const { productId, pickupWindow, quantity } of pieces) {
      const byWindow = totals.get(productId) ?? new Map();
      byWindow.set(pickupWindow, (byWindow.get(pickupWindow) ?? 0) + quantity);
      totals.set(productId, byWindow);
   }
   return totals;
};

/**
 * @param {CoreApp} app
 * @param {string} clientKey
 * @returns {core.Record | null}
 */
const findOrderByClientKey = (app, clientKey) =>
   findRecords(app, 'orders', 'client_key = {:key}', '', 1, 0, { key: clientKey })[0] ?? null;

/**
 * Next sequence for an order number on the day. Taken from the highest existing number,
 * not from a count, so a deleted order cannot cause the next number to repeat.
 *
 * @param {CoreApp} app
 * @param {string} saleDayId
 */
const nextOrderSequence = (app, saleDayId) =>
   findRecords(app, 'orders', 'sale_day = {:day}', '', 0, 0, { day: saleDayId }).reduce(
      (max, order) => Math.max(max, parseOrderSequence(order.getString('number'))),
      0,
   ) + 1;

/**
 * The content of a stored order in the shape of validated input, to compare a replayed
 * request against.
 *
 * @param {CoreApp} app
 * @param {core.Record} order
 */
const toOrderContent = (app, order) => ({
   date: app.findRecordById('sale_days', order.getString('sale_day')).getString('date'),
   pickupWindow: order.getString('pickup_window'),
   customerName: order.getString('customer_name'),
   phone: order.getString('phone'),
   email: order.getString('email'),
   note: order.getString('note'),
   lines: findRecords(app, 'order_items', 'order = {:order}', '', 0, 0, { order: order.id }).map(
      (item) => ({ productId: item.getString('product'), quantity: item.getInt('quantity') }),
   ),
});

/**
 * @param {CoreApp} app
 * @param {string} saleDayId
 * @param {string} phone normalised E.164
 */
const countActiveOrdersForPhone = (app, saleDayId, phone) =>
   app.countRecords(
      'orders',
      $dbx.exp("sale_day = {:day} AND phone = {:phone} AND status != 'cancelled'", {
         day: saleDayId,
         phone,
      }),
   );

/**
 * @param {CoreApp} app
 * @param {string} saleDayId
 * @returns {OrderWithItems[]}
 */
const listOrdersWithItems = (app, saleDayId) => {
   const orders = findRecords(
      app,
      'orders',
      'sale_day = {:day}',
      'pickup_window,customer_name',
      0,
      0,
      {
         day: saleDayId,
      },
   );
   /** @type {Map<string, OrderWithItems['items']>} */
   const itemsByOrder = new Map();
   for (const item of findRecords(app, 'order_items', 'order.sale_day = {:day}', '', 0, 0, {
      day: saleDayId,
   })) {
      const orderId = item.getString('order');
      const items = itemsByOrder.get(orderId) ?? [];
      items.push({
         productId: item.getString('product'),
         quantity: item.getInt('quantity'),
         price: item.getFloat('unit_price'),
      });
      itemsByOrder.set(orderId, items);
   }
   return orders.map((order) => ({
      id: order.id,
      number: order.getString('number'),
      customerName: order.getString('customer_name'),
      phone: order.getString('phone'),
      note: order.getString('note'),
      pickupWindow: order.getString('pickup_window'),
      status: order.getString('status'),
      source: order.getString('source'),
      items: itemsByOrder.get(order.id) ?? [],
   }));
};

module.exports = {
   listOrderedPieces,
   sumByProduct,
   sumByProductAndWindow,
   findOrderByClientKey,
   nextOrderSequence,
   toOrderContent,
   countActiveOrdersForPhone,
   listOrdersWithItems,
};

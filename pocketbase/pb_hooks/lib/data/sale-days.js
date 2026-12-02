// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />

const { findRecords } = require('./records.js');

/**
 * @typedef {{ id: string, date: string, closed: boolean, orderDeadline: string, note: string }} SaleDay
 * @typedef {{ productId: string, preorderLimit: number, counterExtra: number }} Quota
 */

/**
 * PocketBase stores dates as "2026-11-30 16:00:00.000Z"; the API speaks ISO 8601.
 *
 * @param {string} value
 */
const toIsoDateTime = (value) => (value ? value.replace(' ', 'T') : '');

/**
 * @param {core.Record} record
 * @returns {SaleDay}
 */
const toSaleDay = (record) => ({
   id: record.id,
   date: record.getString('date'),
   closed: record.getBool('is_closed'),
   orderDeadline: toIsoDateTime(record.getString('order_deadline')),
   note: record.getString('note'),
});

/**
 * @param {CoreApp} app
 * @param {string} isoDate
 * @returns {core.Record | null}
 */
const findSaleDayRecord = (app, isoDate) =>
   findRecords(app, 'sale_days', 'date = {:date}', '', 1, 0, { date: isoDate })[0] ?? null;

/**
 * @param {CoreApp} app
 * @param {string} saleDayId
 * @returns {Quota[]}
 */
const listQuotas = (app, saleDayId) =>
   findRecords(app, 'quotas', 'sale_day = {:day}', '', 0, 0, { day: saleDayId }).map((record) => ({
      productId: record.getString('product'),
      preorderLimit: record.getInt('preorder_limit'),
      counterExtra: record.getInt('counter_extra'),
   }));

/**
 * @param {CoreApp} app
 * @param {string} saleDayId
 * @returns {Map<string, core.Record>} productId → quota record
 */
const getQuotaRecordsByProduct = (app, saleDayId) =>
   new Map(
      findRecords(app, 'quotas', 'sale_day = {:day}', '', 0, 0, { day: saleDayId }).map(
         (record) => [record.getString('product'), record],
      ),
   );

module.exports = {
   toSaleDay,
   findSaleDayRecord,
   listQuotas,
   getQuotaRecordsByProduct,
};

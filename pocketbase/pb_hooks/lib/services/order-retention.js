// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />
/**
 * Orders carry the customer's name and phone, so they are deleted once no longer needed
 * (GDPR art. 5(1)(e)). Order items go with their order (cascade delete).
 */

const { findRecords } = require('../data/records.js');
const { pragueIsoDate } = require('../domain/prague-time.js');

const DEFAULT_RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Days after the pickup day; `ORDER_RETENTION_DAYS` overrides the default. */
const retentionDays = () => {
   const configured = Number($os.getenv('ORDER_RETENTION_DAYS'));
   return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_RETENTION_DAYS;
};

/**
 * @param {CoreApp} app
 * @param {Date} now
 * @returns {number} deleted orders
 */
const deleteExpiredOrders = (app, now) => {
   const cutoff = pragueIsoDate(new Date(now.getTime() - retentionDays() * DAY_MS));
   let deleted = 0;
   app.runInTransaction((tx) => {
      const expiredDays = findRecords(tx, 'sale_days', 'date < {:cutoff}', '', 0, 0, {
         cutoff,
      });
      for (const day of expiredDays) {
         for (const order of findRecords(tx, 'orders', 'sale_day = {:day}', '', 0, 0, {
            day: day.id,
         })) {
            tx.delete(order);
            deleted += 1;
         }
      }
   });
   return deleted;
};

module.exports = { deleteExpiredOrders, retentionDays };

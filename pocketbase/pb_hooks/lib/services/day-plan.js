// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />
/**
 * What a day bakes and takes orders for: its own sale day and quotas when it has them,
 * otherwise the default day (domain/default-day.js). Every route that plans or sells a day
 * reads it through here, so the website, the order check and the production sheet agree.
 */

const { SETTING_KEYS, getSetting, setSetting } = require('../data/settings.js');
const { findSaleDayRecord, toSaleDay, listQuotas } = require('../data/sale-days.js');
const { addDays } = require('../domain/czech-holidays.js');
const {
   DEFAULT_DEADLINE_TIME,
   toDefaultQuotas,
   parseDefaultQuotas,
   followsDefaultDay,
} = require('../domain/default-day.js');
const { hoursOn } = require('../domain/opening-hours.js');
const { pragueTime } = require('../domain/prague-time.js');

/**
 * @typedef {import('../domain/capacity.js').Quota} Quota
 * @typedef {{ closed: boolean, orderDeadline: string, note: string }} PlannedDay
 * @typedef {{
 *    record: core.Record | null,
 *    day: PlannedDay | null,
 *    quotas: Quota[],
 *    usesDefaults: boolean,
 * }} DayPlan `record` the day's own sale day, `day` null when nothing is planned for the date
 */

/**
 * @param {CoreApp} app
 * @returns {Quota[]}
 */
const getDefaultQuotas = (app) => parseDefaultQuotas(getSetting(app, SETTING_KEYS.DEFAULT_QUOTAS));

/**
 * Entries for unknown products are dropped, so a day created from the default never points
 * at a missing product.
 *
 * @param {CoreApp} app
 * @param {unknown} input `[{ productId, preorderLimit, counterExtra }]`
 * @param {Set<string>} productIds
 */
const setDefaultQuotas = (app, input, productIds) => {
   const quotas = toDefaultQuotas(input).filter((quota) => productIds.has(quota.productId));
   setSetting(app, SETTING_KEYS.DEFAULT_QUOTAS, JSON.stringify(quotas));
};

/**
 * The order deadline of a day that follows the default, as an ISO instant.
 *
 * @param {string} isoDate
 */
const defaultOrderDeadline = (isoDate) =>
   pragueTime(addDays(isoDate, -1), DEFAULT_DEADLINE_TIME).toISOString();

/**
 * @param {CoreApp} app
 * @param {string} isoDate
 * @param {{
 *    today: string,
 *    isStaff: boolean,
 *    openingHours: import('../domain/opening-hours.js').OpeningHours,
 * }} context `today` in Prague
 * @returns {DayPlan}
 */
const getDayPlan = (app, isoDate, { today, isStaff, openingHours }) => {
   const record = findSaleDayRecord(app, isoDate);
   if (record) {
      const day = toSaleDay(record);
      return { record, day, quotas: listQuotas(app, day.id), usesDefaults: false };
   }
   const shopClosed = hoursOn(openingHours, isoDate).closed;
   const quotas = followsDefaultDay(isoDate, { today, isStaff, shopClosed })
      ? getDefaultQuotas(app)
      : [];
   if (quotas.length === 0) {
      return { record: null, day: null, quotas: [], usesDefaults: false };
   }
   return {
      record: null,
      day: { closed: false, orderDeadline: defaultOrderDeadline(isoDate), note: '' },
      quotas,
      usesDefaults: true,
   };
};

/**
 * Called inside the transaction that places the day's first order.
 *
 * @param {CoreApp} app `txApp`
 * @param {string} isoDate
 * @param {PlannedDay} day
 * @param {Quota[]} quotas quotas of existing products
 * @returns {core.Record}
 */
const createSaleDay = (app, isoDate, day, quotas) => {
   const record = new Record(app.findCollectionByNameOrId('sale_days'));
   record.set('date', isoDate);
   record.set('is_closed', day.closed);
   record.set('order_deadline', day.orderDeadline);
   record.set('note', day.note);
   app.save(record);

   const quotasCollection = app.findCollectionByNameOrId('quotas');
   for (const quota of quotas) {
      const quotaRecord = new Record(quotasCollection);
      quotaRecord.set('sale_day', record.id);
      quotaRecord.set('product', quota.productId);
      quotaRecord.set('preorder_limit', quota.preorderLimit);
      quotaRecord.set('counter_extra', quota.counterExtra);
      app.save(quotaRecord);
   }
   return record;
};

module.exports = {
   getDefaultQuotas,
   setDefaultQuotas,
   defaultOrderDeadline,
   getDayPlan,
   createSaleDay,
};

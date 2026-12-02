// @ts-check
/// <reference path="../../pb_data/types.d.ts" />

const { isIsoDate } = require('./domain/orders.js');
const { CS } = require('./i18n/cs.js');

/**
 * Staff are regular auth records of the `users` collection (superusers use `/_/`).
 *
 * @param {core.RequestEvent} e
 */
const isStaff = (e) => e.auth?.collection().name === 'users';

/**
 * @param {core.RequestEvent} e
 * @returns {string}
 */
const requireDateQuery = (e) => {
   const date = e.request?.url?.query().get('date');
   if (!isIsoDate(date)) {
      throw new BadRequestError(CS.staff.invalidDate);
   }
   return date;
};

module.exports = { isStaff, requireDateQuery };

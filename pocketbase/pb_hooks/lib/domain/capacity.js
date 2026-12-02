// @ts-check
/**
 * A quota caps how many pieces of a product can be pre-ordered for a day; the rest of the
 * batch stays on the counter. These functions only compute: the check itself runs inside a
 * database transaction (services/place-order.js).
 */

const { CS } = require('../i18n/cs.js');

/**
 * @typedef {{ closed: boolean, orderDeadline: string }} SaleDay
 * @typedef {{ productId: string, preorderLimit: number, counterExtra: number }} Quota
 * @typedef {{ limit: number, ordered: number, remaining: number }} Availability
 * @typedef {'not_open' | 'no_preorders' | 'closed' | 'after_hours' | 'past_deadline'} ClosedReason
 * @typedef {{ open: true } | { open: false, code: ClosedReason, reason: string }} DayStatus
 */

/**
 * Staff may still record phone orders on a day the shop is closed, after the deadline and
 * after closing time, so those three apply to customers only.
 *
 * Why a day is closed, as a stable code for the website:
 *    not_open        no sale day set up yet
 *    closed          the bakery does not bake that day: closed in Plán pečení or by the
 *                    opening hours
 *    after_hours     the shop has already closed that day
 *    past_deadline   pre-orders are over, the counter is still open
 * The website sees 'no_preorders' instead of 'not_open' (upcoming-days.js).
 *
 * @param {SaleDay | null} day
 * @param {Date} now
 * @param {{ isStaff: boolean, shopClosed?: boolean, closesAt?: Date | null }} options
 *    `shopClosed` and `closesAt` come from the opening hours; omitted = no opening-hours rule
 * @returns {DayStatus}
 */
const getDayStatus = (day, now, { isStaff, shopClosed = false, closesAt = null }) => {
   if (!isStaff && shopClosed) {
      return { open: false, code: 'closed', reason: CS.day.closed };
   }
   if (!day) {
      return { open: false, code: 'not_open', reason: CS.day.notOpen };
   }
   if (day.closed) {
      return { open: false, code: 'closed', reason: CS.day.closed };
   }
   if (isStaff) {
      return { open: true };
   }
   if (closesAt && now.getTime() >= closesAt.getTime()) {
      return { open: false, code: 'after_hours', reason: CS.day.afterHours };
   }
   if (day.orderDeadline) {
      const deadline = new Date(day.orderDeadline);
      if (!Number.isNaN(deadline.getTime()) && now.getTime() >= deadline.getTime()) {
         return { open: false, code: 'past_deadline', reason: CS.day.pastDeadline };
      }
   }
   return { open: true };
};

/**
 * @param {Quota[]} quotas
 * @param {Map<string, number>} orderedByProduct pieces already ordered (cancelled orders excluded)
 * @returns {Map<string, Availability>}
 */
const computeAvailability = (quotas, orderedByProduct) =>
   new Map(
      quotas.map((quota) => {
         const ordered = orderedByProduct.get(quota.productId) ?? 0;
         return [
            quota.productId,
            {
               limit: quota.preorderLimit,
               ordered,
               remaining: Math.max(0, quota.preorderLimit - ordered),
            },
         ];
      }),
   );

/**
 * @param {Array<{ productId: string, quantity: number }>} lines
 * @param {Map<string, Availability>} availability
 * @param {(productId: string) => string} nameOf
 * @returns {string[]} one customer-facing message per line that does not fit; empty = fits
 */
const findCapacityProblems = (lines, availability, nameOf) =>
   lines.flatMap((line) => {
      const slot = availability.get(line.productId);
      const name = nameOf(line.productId);
      if (!slot || slot.limit <= 0) {
         return [CS.capacity.notOffered(name)];
      }
      if (slot.remaining === 0) {
         return [CS.capacity.soldOut(name)];
      }
      if (line.quantity > slot.remaining) {
         return [CS.capacity.onlyLeft(name, slot.remaining)];
      }
      return [];
   });

module.exports = { getDayStatus, computeAvailability, findCapacityProblems };

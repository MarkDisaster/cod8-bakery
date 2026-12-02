// @ts-check
/**
 * Pickup windows are informational only: capacity is enforced per day, not per window.
 */

const { earlierClockTime } = require('./opening-hours.js');
const { pragueTime } = require('./prague-time.js');

/** @typedef {{ id: string, from: string, to: string, label: string }} PickupWindow */

/** @type {ReadonlyArray<Readonly<PickupWindow>>} */
const PICKUP_WINDOWS = Object.freeze([
   Object.freeze({ id: '07-09', from: '07:00', to: '09:00', label: '7–9' }),
   Object.freeze({ id: '09-11', from: '09:00', to: '11:00', label: '9–11' }),
   Object.freeze({ id: '11-13', from: '11:00', to: '13:00', label: '11–13' }),
]);

/**
 * @param {unknown} id
 * @returns {boolean}
 */
const isPickupWindowId = (id) => PICKUP_WINDOWS.some((window) => window.id === id);

/**
 * The windows a day offers: those that overlap its opening hours, so a shop that closes at
 * 11:00 does not offer 11–13. A day closed by the opening hours is baked only when staff set it
 * up, and then offers every window; so does a day whose hours miss them all.
 *
 * The windows themselves are fixed (the `orders.pickup_window` field lists them): opening hours
 * outside 7–13 need new windows here and in that field.
 *
 * @param {import('./opening-hours.js').DayHours} hours that day's opening hours
 * @returns {ReadonlyArray<Readonly<PickupWindow>>}
 */
const pickupWindowsFor = (hours) => {
   if (hours.closed) {
      return PICKUP_WINDOWS;
   }
   const offered = PICKUP_WINDOWS.filter(
      (window) => window.from < hours.closes && window.to > hours.opens,
   );
   return offered.length > 0 ? offered : PICKUP_WINDOWS;
};

/**
 * When the day's last pickup window opens, or when the shop closes if that is earlier: a later
 * deadline would accept orders that can no longer be picked up. A closed day has no closing
 * time, so only the pickup window counts.
 *
 * @param {import('./opening-hours.js').DayHours} hours that day's opening hours
 */
const latestOrderDeadlineTime = (hours) => {
   const lastWindowOpens = PICKUP_WINDOWS[PICKUP_WINDOWS.length - 1].from;
   return hours.closed ? lastWindowOpens : earlierClockTime(lastWindowOpens, hours.closes);
};

/**
 * The instant of {@link latestOrderDeadlineTime} on a day (PocketBase runtime only).
 *
 * @param {string} isoDate
 * @param {import('./opening-hours.js').DayHours} hours that day's opening hours
 */
const latestOrderDeadline = (isoDate, hours) => pragueTime(isoDate, latestOrderDeadlineTime(hours));

/**
 * What the day offers, plus any window an existing order has — the opening hours may have
 * changed since it was placed.
 *
 * @param {import('./opening-hours.js').DayHours} hours that day's opening hours
 * @param {string[]} orderedWindowIds pickup windows of the day's orders
 * @returns {Array<Readonly<PickupWindow>>}
 */
const windowsInUse = (hours, orderedWindowIds) => {
   const offered = pickupWindowsFor(hours);
   return PICKUP_WINDOWS.filter(
      (window) => offered.includes(window) || orderedWindowIds.includes(window.id),
   );
};

module.exports = {
   PICKUP_WINDOWS,
   windowsInUse,
   isPickupWindowId,
   pickupWindowsFor,
   latestOrderDeadlineTime,
   latestOrderDeadline,
};

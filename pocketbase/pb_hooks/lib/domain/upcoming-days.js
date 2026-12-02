// @ts-check
/**
 * The days the order form offers: the next few days the bakery bakes, by the opening hours
 * rather than by what is set up in Plán pečení. A date with nothing to pre-order is still shown
 * ('no_preorders'); days the bakery does not bake are skipped, and so is today once the shop
 * has closed.
 *
 * Pure functions: the caller passes the instant the shop closes on each date (prague-time.js
 * needs PocketBase's bindings).
 */

const { CS } = require('../i18n/cs.js');
const { getDayStatus } = require('./capacity.js');
const { addDays } = require('./czech-holidays.js');

const SHOWN_DAYS = 3;

/** How far ahead to look for them — two weeks cover the longest closures (Christmas). */
const SEARCH_DAYS = 14;

/** A date nothing is set up for in Plán pečení: an ordinary day with no deadline. */
const NOT_SET_UP = Object.freeze({ closed: false, orderDeadline: '' });

/**
 * @typedef {{ date: string, closed: boolean, orderDeadline: string }} DatedSaleDay
 * @typedef {{ shopClosed: boolean, closesAt: Date | null }} ShopHours
 * @typedef {import('./capacity.js').DayStatus} DayStatus
 * @typedef {{
 *    date: string,
 *    isOpen: boolean,
 *    closedReason: '' | import('./capacity.js').ClosedReason,
 *    orderDeadline: string,
 * }} UpcomingDay
 */

/**
 * "YYYY-MM-DD" of `count` consecutive calendar days, `from` included.
 *
 * @param {string} from
 * @param {number} [count]
 */
const calendarDaysFrom = (from, count = SEARCH_DAYS) =>
   Array.from({ length: count }, (_, offset) => addDays(from, offset));

/**
 * Like getDayStatus for customers, except that a date without a sale day is an ordinary day,
 * and an open day with nothing to pre-order is 'no_preorders'.
 *
 * @param {{ closed: boolean, orderDeadline: string } | null} day
 * @param {boolean} hasOffer at least one active product can be pre-ordered that day
 * @param {Date} now
 * @param {ShopHours} shopHours
 * @returns {DayStatus}
 */
const customerDayStatus = (day, hasOffer, now, shopHours) => {
   const status = getDayStatus(day ?? NOT_SET_UP, now, { isStaff: false, ...shopHours });
   return status.open && !hasOffer
      ? { open: false, code: 'no_preorders', reason: CS.day.noPreorders }
      : status;
};

/**
 * @param {{
 *    today: string,
 *    now: Date,
 *    saleDays: DatedSaleDay[],
 *    offeredDates: Set<string>,
 *    shopHoursOn: (isoDate: string) => ShopHours,
 * }} input `offeredDates` are the dates with something to pre-order
 * @returns {UpcomingDay[]}
 */
const buildUpcomingDays = ({ today, now, saleDays, offeredDates, shopHoursOn }) => {
   const saleDaysByDate = new Map(saleDays.map((day) => [day.date, day]));
   return calendarDaysFrom(today)
      .flatMap((date) => {
         const shopHours = shopHoursOn(date);
         const day = saleDaysByDate.get(date) ?? null;
         const hasClosed =
            shopHours.closesAt !== null && now.getTime() >= shopHours.closesAt.getTime();
         if (day?.closed || shopHours.shopClosed || (date === today && hasClosed)) {
            return [];
         }
         const status = customerDayStatus(day, offeredDates.has(date), now, shopHours);
         /** @type {UpcomingDay} */
         const upcoming = {
            date,
            isOpen: status.open,
            closedReason: status.open ? '' : status.code,
            orderDeadline: day?.orderDeadline ?? '',
         };
         return [upcoming];
      })
      .slice(0, SHOWN_DAYS);
};

module.exports = {
   SHOWN_DAYS,
   SEARCH_DAYS,
   calendarDaysFrom,
   customerDayStatus,
   buildUpcomingDays,
};

// @ts-check
/**
 * Opening hours in two groups: Monday to Friday, and weekends with Czech public holidays.
 * Times are Prague wall-clock "HH:MM" (opens < closes, no overnight hours).
 *
 * Pure functions: turning "HH:MM" on a date into an instant needs PocketBase's time zone
 * bindings (prague-time.js), so callers pass instants in.
 */

/** @typedef {'weekdays' | 'weekendsAndHolidays'} DayGroup */
/**
 * `opens`/`closes` are "HH:MM" when the group is open; a closed group keeps them only as a
 * prefill for reopening it ('' when there is nothing valid to keep).
 *
 * @typedef {{ closed: boolean, opens: string, closes: string }} DayHours
 * @typedef {Record<DayGroup, DayHours>} OpeningHours
 * @typedef {{ ok: true, value: OpeningHours }
 *    | { ok: false, fieldErrors: Record<string, string> }} OpeningHoursValidation
 */

const { CS } = require('../i18n/cs.js');
const { czechHolidayOn } = require('./czech-holidays.js');

const DAY_GROUPS = /** @type {const} */ (['weekdays', 'weekendsAndHolidays']);

/** @type {Readonly<OpeningHours>} */
const DEFAULT_OPENING_HOURS = Object.freeze({
   weekdays: Object.freeze({ closed: false, opens: '07:00', closes: '13:00' }),
   weekendsAndHolidays: Object.freeze({ closed: true, opens: '07:00', closes: '13:00' }),
});

/**
 * @param {unknown} value
 * @returns {value is string} "HH:MM", 00:00–23:59, zero-padded
 */
const isClockTime = (value) =>
   typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);

/**
 * "HH:MM" times are zero-padded, so they compare as strings.
 *
 * @param {string} a
 * @param {string} b
 */
const earlierClockTime = (a, b) => (a <= b ? a : b);

/** @param {unknown} value */
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Errors are keyed by field path ("weekdays.closes"), one per field. The times of a closed
 * group are not checked; valid ones are kept so reopening the group starts from them.
 *
 * @param {unknown} input
 * @returns {OpeningHoursValidation}
 */
const validateOpeningHours = (input) => {
   const source = isRecord(input) ? /** @type {Record<string, unknown>} */ (input) : {};
   /** @type {Record<string, string>} */
   const fieldErrors = {};
   /** @type {Partial<OpeningHours>} */
   const value = {};

   for (const group of DAY_GROUPS) {
      const entry = isRecord(source[group])
         ? /** @type {Record<string, unknown>} */ (source[group])
         : {};
      const closed = entry.closed === true;
      const { opens, closes } = entry;
      if (closed) {
         value[group] = {
            closed,
            opens: isClockTime(opens) ? opens : '',
            closes: isClockTime(closes) ? closes : '',
         };
         continue;
      }
      if (!isClockTime(opens)) {
         fieldErrors[`${group}.opens`] = CS.openingHours.invalidTime;
      }
      if (!isClockTime(closes)) {
         fieldErrors[`${group}.closes`] = CS.openingHours.invalidTime;
      } else if (isClockTime(opens) && closes <= opens) {
         fieldErrors[`${group}.closes`] = CS.openingHours.closesBeforeOpens;
      }
      value[group] = { closed, opens: String(opens ?? ''), closes: String(closes ?? '') };
   }

   return Object.keys(fieldErrors).length > 0
      ? { ok: false, fieldErrors }
      : { ok: true, value: /** @type {OpeningHours} */ (value) };
};

/**
 * Anything unset or invalid falls back to the default as a whole, so a bad value in the
 * database never opens the shop around the clock.
 *
 * @param {string} stored JSON
 * @returns {OpeningHours}
 */
const toOpeningHours = (stored) => {
   /** @type {unknown} */
   let parsed = null;
   try {
      parsed = stored ? JSON.parse(stored) : null;
   } catch {
      parsed = null;
   }
   const validation = validateOpeningHours(parsed);
   return validation.ok ? validation.value : DEFAULT_OPENING_HOURS;
};

/**
 * A calendar date has the same weekday in every time zone, so it is read in UTC.
 *
 * @param {string} isoDate "YYYY-MM-DD"
 * @returns {DayGroup}
 */
const dayGroupOf = (isoDate) => {
   const sundayFirst = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
   const isWeekend = sundayFirst === 0 || sundayFirst === 6;
   return isWeekend || czechHolidayOn(isoDate) !== '' ? 'weekendsAndHolidays' : 'weekdays';
};

/**
 * @param {OpeningHours} openingHours
 * @param {string} isoDate "YYYY-MM-DD"
 * @returns {DayHours}
 */
const hoursOn = (openingHours, isoDate) => openingHours[dayGroupOf(isoDate)];

module.exports = {
   DAY_GROUPS,
   DEFAULT_OPENING_HOURS,
   isClockTime,
   earlierClockTime,
   validateOpeningHours,
   toOpeningHours,
   dayGroupOf,
   hoursOn,
};

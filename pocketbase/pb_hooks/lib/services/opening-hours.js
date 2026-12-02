// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />

const { SETTING_KEYS, getSetting, setSetting } = require('../data/settings.js');
const { hoursOn, toOpeningHours, validateOpeningHours } = require('../domain/opening-hours.js');
const { pragueTime } = require('../domain/prague-time.js');

/**
 * @param {CoreApp} app
 * @returns {import('../domain/opening-hours.js').OpeningHours}
 */
const getOpeningHours = (app) => toOpeningHours(getSetting(app, SETTING_KEYS.OPENING_HOURS));

/**
 * @param {CoreApp} app
 * @param {unknown} input
 * @returns {import('../domain/opening-hours.js').OpeningHoursValidation}
 */
const setOpeningHours = (app, input) => {
   const validation = validateOpeningHours(input);
   if (validation.ok) {
      setSetting(app, SETTING_KEYS.OPENING_HOURS, JSON.stringify(validation.value));
   }
   return validation;
};

/**
 * @param {import('../domain/opening-hours.js').OpeningHours} openingHours
 * @param {string} isoDate "YYYY-MM-DD"
 * @returns {{ shopClosed: boolean, closesAt: Date | null }} `closesAt` is null when closed
 */
const shopHoursOn = (openingHours, isoDate) => {
   const hours = hoursOn(openingHours, isoDate);
   return hours.closed
      ? { shopClosed: true, closesAt: null }
      : { shopClosed: false, closesAt: pragueTime(isoDate, hours.closes) };
};

module.exports = { getOpeningHours, setOpeningHours, shopHoursOn };

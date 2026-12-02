/// <reference path="../../../pb_data/types.d.ts" />
// @ts-check
/**
 * Prague time independent of the server's zone. goja has no `Intl`, so the zone comes from
 * PocketBase's `DateTime`/`Timezone` bindings (Go's IANA database, DST included).
 *
 * Runs only inside PocketBase; tests/integration/prague-time.test.ts covers it there.
 */

const PRAGUE = 'Europe/Prague';

/** Go's reference layout for "YYYY-MM-DD". */
const GO_ISO_DATE_LAYOUT = '2006-01-02';

/**
 * "YYYY-MM-DD" of the given instant as a calendar day in Prague.
 *
 * @param {Date} instant
 */
const pragueIsoDate = (instant) =>
   new DateTime(instant.toISOString()).time().in(new Timezone(PRAGUE)).format(GO_ISO_DATE_LAYOUT);

/**
 * @param {string} isoDate "YYYY-MM-DD"
 * @param {string} time "HH:MM"
 */
const pragueTime = (isoDate, time) =>
   new Date(new DateTime(`${isoDate} ${time}:00`, PRAGUE).time().unixMilli());

module.exports = { pragueIsoDate, pragueTime };

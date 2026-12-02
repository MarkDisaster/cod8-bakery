// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />
/**
 * Server-side key/value settings (superuser-only collection), e.g. POS credentials.
 * Hooks bypass collection rules, so they can read what staff and the public cannot.
 *
 * Lookups use a multiple-record query: single-record ones throw for "not found" and for real
 * database errors alike.
 */

const { findRecords } = require('./records.js');

const SETTING_KEYS = Object.freeze({
   POS_API_KEY: 'pos_api_key',
   POS_UNIT_ID: 'pos_unit_id',
   POS_LAST_SYNC: 'pos_last_sync',
   OPENING_HOURS: 'opening_hours',
   DEFAULT_QUOTAS: 'default_quotas',
});

/**
 * @param {CoreApp} app
 * @param {string} key
 * @returns {core.Record | null}
 */
const findSettingRecord = (app, key) =>
   findRecords(app, 'settings', 'key = {:key}', '', 1, 0, { key })[0] ?? null;

/**
 * @param {CoreApp} app
 * @param {string} key
 */
const getSetting = (app, key) => findSettingRecord(app, key)?.getString('value') ?? '';

/**
 * @param {CoreApp} app
 * @param {string} key
 * @param {string} value
 */
const setSetting = (app, key, value) => {
   let record = findSettingRecord(app, key);
   if (!record) {
      record = new Record(app.findCollectionByNameOrId('settings'));
      record.set('key', key);
   }
   record.set('value', value);
   app.save(record);
};

module.exports = { SETTING_KEYS, getSetting, setSetting };

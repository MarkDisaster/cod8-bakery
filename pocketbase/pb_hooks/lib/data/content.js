// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />
/**
 * The website's existing content record (`obsah`), see domain/menu.js for its shape.
 */

const { findRecords } = require('./records.js');

/**
 * @param {CoreApp} app
 * @returns {core.Record | null}
 */
const findContentRecord = (app) => findRecords(app, 'obsah', "id != ''", '', 1, 0)[0] ?? null;

/**
 * @param {core.Record} record
 * @param {'cenik' | 'tabule'} field
 * @param {unknown} fallback
 */
const readJson = (record, field, fallback) => {
   try {
      return JSON.parse(record.getString(field) || 'null') ?? fallback;
   } catch {
      return fallback;
   }
};

/**
 * @param {core.Record} record
 * @returns {{ menu: any[], board: any }}
 */
const readContent = (record) => ({
   menu: /** @type {any[]} */ (readJson(record, 'cenik', [])),
   board: readJson(record, 'tabule', null),
});

module.exports = { findContentRecord, readContent };

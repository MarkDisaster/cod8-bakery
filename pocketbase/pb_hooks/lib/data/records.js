// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />
/**
 * The generated PocketBase types declare query results as `Array<Record | undefined>`,
 * although the returned arrays never contain gaps. A type guard narrows them to `Record[]`
 * without a type assertion.
 */

/**
 * @param {core.Record | undefined} record
 * @returns {record is core.Record}
 */
const isRecord = (record) => record !== undefined;

/**
 * @param {CoreApp} app
 * @param {string} collection name or id
 * @param {string} filter
 * @param {string} sort
 * @param {number} limit 0 = all
 * @param {number} offset
 * @param {dbx.Params} [params] values for the `{:name}` placeholders in `filter`
 * @returns {core.Record[]}
 */
const findRecords = (app, collection, filter, sort, limit, offset, params) =>
   (params
      ? app.findRecordsByFilter(collection, filter, sort, limit, offset, params)
      : app.findRecordsByFilter(collection, filter, sort, limit, offset)
   ).filter(isRecord);

module.exports = { findRecords };

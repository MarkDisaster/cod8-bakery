// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />
/** `app` is `$app` or a transactional `txApp`. */

const { findRecords } = require('./records.js');

/**
 * @typedef {{
 *    id: string, name: string, webName: string, category: string, price: number,
 *    sortOrder: number, isActive: boolean, posId: string, posCode: string, inPos: boolean,
 *    webDecided: boolean, posCategory: string,
 * }} Product
 */

/**
 * @param {core.Record} record
 * @returns {Product}
 */
const toProduct = (record) => ({
   id: record.id,
   name: record.getString('name'),
   webName: record.getString('web_name'),
   category: record.getString('category'),
   price: record.getFloat('price'),
   sortOrder: record.getInt('sort_order'),
   isActive: record.getBool('is_active'),
   posId: record.getString('pos_id'),
   posCode: record.getString('pos_code'),
   inPos: record.getBool('in_pos'),
   webDecided: record.getBool('web_decided'),
   posCategory: record.getString('pos_category'),
});

/**
 * @param {CoreApp} app
 * @returns {Product[]} sorted the way the shop lists them
 */
const listProducts = (app) =>
   findRecords(app, 'products', "id != ''", 'sort_order,name', 0, 0).map(toProduct);

/**
 * @param {CoreApp} app
 * @returns {Map<string, Product>}
 */
const getProductsById = (app) => new Map(listProducts(app).map((product) => [product.id, product]));

/** @param {Product | undefined} product */
const displayName = (product) => product?.webName || product?.name || '?';

module.exports = { toProduct, listProducts, getProductsById, displayName };

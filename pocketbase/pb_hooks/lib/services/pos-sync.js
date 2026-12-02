// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />
/**
 * The POS (KASAmax) is the source of truth for product name and price; the website keeps
 * description, tag, category and visibility.
 */

const { findRecords } = require('../data/records.js');
const { parseShoptetExport, planPosSync, looksLikeBrokenExport } = require('../domain/pos-sync.js');
const { applyPosPrices, readMenuVisibility } = require('../domain/menu.js');
const { listProducts } = require('../data/catalog.js');
const { findContentRecord, readContent } = require('../data/content.js');
const { SETTING_KEYS, getSetting, setSetting } = require('../data/settings.js');
const { CS } = require('../i18n/cs.js');

const KASAMAX_API_URL = 'https://ext.kasamax.cz/ext';
const POS_REQUEST_TIMEOUT_S = 20;

const PRODUCT_FIELDS = Object.freeze({
   posId: 'pos_id',
   name: 'name',
   price: 'price',
   inPos: 'in_pos',
   posCategory: 'pos_category',
});

/**
 * @typedef {{ itemCount: number, updated: number, created: number, missing: number, pricesChanged: number }} SyncSummary
 */

/**
 * @param {CoreApp} app
 * @returns {string} raw export XML
 */
const fetchCatalogueExport = (app) => {
   const apiKey = getSetting(app, SETTING_KEYS.POS_API_KEY);
   const unitId = getSetting(app, SETTING_KEYS.POS_UNIT_ID);
   if (!apiKey || !unitId) {
      throw new Error(CS.staff.posNotConfigured);
   }
   const response = $http.send({
      method: 'GET',
      url: `${KASAMAX_API_URL}/unit/${encodeURIComponent(unitId)}/price-list/export/shoptet-update`,
      headers: { 'x-api-key': apiKey },
      timeout: POS_REQUEST_TIMEOUT_S,
   });
   if (response.statusCode < 200 || response.statusCode >= 300) {
      throw new Error(CS.staff.posHttpError(response.statusCode));
   }
   const xml = toString(response.body);
   // An error page served with 200 would otherwise parse as an empty catalogue.
   if (!/<SHOP[\s>]/.test(xml)) {
      throw new Error(CS.staff.posUnexpectedResponse);
   }
   return xml;
};

/**
 * A product can be ordered when it is sold by the POS and shown on the website. Recomputed
 * after every sync and every price-list save.
 *
 * @param {CoreApp} app
 * @param {Map<string, boolean>} visibilityByWebName
 */
const refreshOrderability = (app, visibilityByWebName) => {
   for (const record of findRecords(app, 'products', "id != ''", '', 0, 0)) {
      const webName = record.getString('web_name');
      const isActive =
         Boolean(webName) && visibilityByWebName.get(webName) === true && record.getBool('in_pos');
      if (record.getBool('is_active') !== isActive) {
         record.set('is_active', isActive);
         app.save(record);
      }
   }
};

/**
 * @param {CoreApp} app
 * @returns {Map<string, number>} web name → POS price, for website items the POS sells
 */
const posPricesByWebName = (app) =>
   new Map(
      listProducts(app)
         .filter((product) => product.webName && product.inPos)
         .map((product) => [product.webName, product.price]),
   );

/**
 * @param {CoreApp} app
 * @returns {SyncSummary}
 */
const syncCatalogue = (app) => {
   const posItems = parseShoptetExport(fetchCatalogueExport(app));

   /** @type {SyncSummary} */
   const summary = {
      itemCount: posItems.length,
      updated: 0,
      created: 0,
      missing: 0,
      pricesChanged: 0,
   };

   app.runInTransaction((tx) => {
      const products = listProducts(tx);
      const previousCount = products.filter((product) => product.inPos).length;
      if (looksLikeBrokenExport(posItems.length, previousCount)) {
         throw new Error(CS.staff.posExportTooSmall(posItems.length, previousCount));
      }
      const plan = planPosSync(products, posItems);

      for (const { id, changes } of plan.updates) {
         const record = tx.findRecordById('products', id);
         for (const [field, value] of Object.entries(changes)) {
            record.set(PRODUCT_FIELDS[field], value);
         }
         tx.save(record);
      }

      const productsCollection = tx.findCollectionByNameOrId('products');
      for (const item of plan.created) {
         const record = new Record(productsCollection);
         record.set('name', item.name);
         record.set('price', item.price);
         record.set('vat_rate', item.vatRate);
         record.set('pos_id', item.posId);
         record.set('pos_code', item.code);
         record.set('pos_category', item.category);
         record.set('in_pos', true);
         record.set('web_decided', false); // waits in the admin: show on the website or not
         record.set('sort_order', 999);
         tx.save(record);
      }

      for (const id of plan.missing) {
         const record = tx.findRecordById('products', id);
         record.set('in_pos', false);
         tx.save(record);
      }

      const contentRecord = findContentRecord(tx);
      if (contentRecord) {
         const content = readContent(contentRecord);
         const next = applyPosPrices(content, posPricesByWebName(tx));
         if (next.changed > 0) {
            // Saving the price list fires content.pb.js, which recomputes orderability once
            // this transaction has committed (onRecordAfterUpdateSuccess is delayed until
            // then) — so not a second time here.
            contentRecord.set('cenik', next.menu);
            contentRecord.set('tabule', next.board);
            tx.save(contentRecord);
         } else {
            // The price list is unchanged, so no hook runs: recompute here, inside the
            // transaction, for products that have left or come back to the POS.
            refreshOrderability(tx, readMenuVisibility(next.menu));
         }
         summary.pricesChanged = next.changed;
      }

      summary.updated = plan.updates.length;
      summary.created = plan.created.length;
      summary.missing = plan.missing.length;
      setSetting(
         tx,
         SETTING_KEYS.POS_LAST_SYNC,
         JSON.stringify({ at: new Date().toISOString(), ...summary }),
      );
   });

   return summary;
};

module.exports = { syncCatalogue, refreshOrderability, posPricesByWebName };

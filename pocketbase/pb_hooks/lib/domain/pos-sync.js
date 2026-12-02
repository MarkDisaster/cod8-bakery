// @ts-check
/**
 * Source: KASAmax GET /ext/unit/{unit}/price-list/export/shoptet-update (Shoptet XML).
 * The export contains only items that have an EAN, and prices come from the unit's price
 * list, not from the item's recommended price.
 */

/**
 * @typedef {{ posId: string, name: string, code: string, ean: string, price: number, vatRate: number, category: string }} PosItem
 * @typedef {{ id: string, posId: string, posCode: string, name: string, price: number, inPos: boolean, posCategory: string }} ProductSnapshot
 * @typedef {{
 *    updates: Array<{ id: string, changes: Partial<ProductSnapshot> }>,
 *    created: PosItem[],
 *    missing: string[],
 * }} SyncPlan
 */

/** @param {string} text */
const decodeXml = (text) =>
   text
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
      .replace(/&amp;/g, '&');

/**
 * @param {string} block
 * @param {string} tag
 */
const readTag = (block, tag) => {
   const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(block);
   return match ? decodeXml(match[1]).trim() : '';
};

/**
 * `<CATEGORIES><CATEGORY id="…">Name</CATEGORY>…</CATEGORIES>` (the attribute is optional);
 * KASAmax sends one group per item, so the first one is taken.
 *
 * @param {string} block
 */
const readCategory = (block) => {
   const categories = /<CATEGORIES>([\s\S]*?)<\/CATEGORIES>/.exec(block)?.[1] ?? '';
   const match = /<CATEGORY(?:\s[^>]*)?>([\s\S]*?)<\/CATEGORY>/.exec(categories);
   return match ? decodeXml(match[1]).trim() : '';
};

/**
 * PocketBase's JS runtime has no XML parser; the export is flat, so a tolerant tag reader
 * is enough.
 *
 * @param {unknown} xml
 * @returns {PosItem[]}
 */
const parseShoptetExport = (xml) => {
   /** @type {PosItem[]} */
   const items = [];
   for (const [, block] of String(xml ?? '').matchAll(/<SHOPITEM>([\s\S]*?)<\/SHOPITEM>/g)) {
      const posId = readTag(block, 'EXTERNAL_ID');
      const name = readTag(block, 'NAME');
      const price = Number(readTag(block, 'PRICE').replace(',', '.'));
      if (!posId || !name || !Number.isFinite(price)) {
         continue;
      }
      items.push({
         posId,
         name,
         code: readTag(block, 'CODE'),
         ean: readTag(block, 'EAN'),
         price,
         vatRate: Number(readTag(block, 'VAT')) || 0,
         category: readCategory(block),
      });
   }
   return items;
};

/**
 * Products are matched by their point-of-sale ID. The very first sync links them by
 * item code (KASAmax `internalIdentifier`); after that the ID sticks, so renaming an
 * item or changing its EAN in the POS does not break the link.
 *
 * @param {ProductSnapshot[]} products
 * @param {PosItem[]} posItems
 * @returns {SyncPlan}
 */
const planPosSync = (products, posItems) => {
   const byPosId = new Map(
      products.filter((product) => product.posId).map((product) => [product.posId, product]),
   );
   const byCode = new Map(
      products.filter((product) => product.posCode).map((product) => [product.posCode, product]),
   );
   /** @type {Set<string>} */
   const seen = new Set();
   /** @type {SyncPlan} */
   const plan = { updates: [], created: [], missing: [] };

   for (const item of posItems) {
      const product = byPosId.get(item.posId) ?? (item.code ? byCode.get(item.code) : undefined);
      if (!product) {
         plan.created.push(item);
         continue;
      }
      seen.add(product.id);

      /** @type {Partial<ProductSnapshot>} */
      const changes = {};
      if (product.posId !== item.posId) {
         changes.posId = item.posId;
      }
      if (product.name !== item.name) {
         changes.name = item.name;
      }
      if (Number(product.price) !== item.price) {
         changes.price = item.price;
      }
      // Kept current, so a new item waiting in the admin offers the POS group as its category.
      if ((product.posCategory ?? '') !== item.category) {
         changes.posCategory = item.category;
      }
      if (!product.inPos) {
         changes.inPos = true;
      }
      if (Object.keys(changes).length > 0) {
         plan.updates.push({ id: product.id, changes });
      }
   }

   plan.missing = products
      .filter(
         (product) => product.inPos && !seen.has(product.id) && (product.posId || product.posCode),
      )
      .map((product) => product.id);
   return plan;
};

/**
 * Empty, or missing more than half of the items the POS sold at the last sync: applying such
 * an export would take most of the bakery's products off the website at once.
 *
 * @param {number} itemCount items in the new export
 * @param {number} previousCount products the POS sold at the last sync
 */
const looksLikeBrokenExport = (itemCount, previousCount) =>
   itemCount === 0 || itemCount < previousCount / 2;

module.exports = { parseShoptetExport, planPosSync, looksLikeBrokenExport };

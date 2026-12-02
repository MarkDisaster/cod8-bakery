// @ts-check
/**
 * @typedef {{ id: string, name: string, category: string }} Product
 * @typedef {{ productId: string, counterExtra: number }} QuotaExtra
 * @typedef {{
 *    productId: string,
 *    name: string,
 *    category: string,
 *    ordered: number,
 *    counterExtra: number,
 *    total: number,
 *    byPickupWindow: Record<string, number>,
 * }} ProductionRow
 */

/**
 * A product appears when it has a quota or an order. The order of `products` is
 * preserved — the caller sorts them the way the shop wants them on paper.
 *
 * @param {Product[]} products
 * @param {QuotaExtra[]} quotas
 * @param {Map<string, Map<string, number>>} orderedByProductAndWindow productId → windowId → pieces
 * @param {ReadonlyArray<{ id: string }>} pickupWindows
 * @returns {ProductionRow[]}
 */
const buildProductionSheet = (products, quotas, orderedByProductAndWindow, pickupWindows) => {
   const extraByProduct = new Map(quotas.map((quota) => [quota.productId, quota.counterExtra]));

   return products.flatMap((product) => {
      const byWindow = orderedByProductAndWindow.get(product.id) ?? new Map();
      const ordered = [...byWindow.values()].reduce((sum, pieces) => sum + pieces, 0);
      if (!extraByProduct.has(product.id) && ordered === 0) {
         return [];
      }

      const counterExtra = extraByProduct.get(product.id) ?? 0;
      return [
         {
            productId: product.id,
            name: product.name,
            category: product.category,
            ordered,
            counterExtra,
            total: ordered + counterExtra,
            byPickupWindow: Object.fromEntries(
               pickupWindows.map((window) => [window.id, byWindow.get(window.id) ?? 0]),
            ),
         },
      ];
   });
};

module.exports = { buildProductionSheet };

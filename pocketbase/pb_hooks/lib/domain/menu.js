// @ts-check
/**
 * The `obsah` collection. Its shape belongs to the existing website and must stay compatible
 * with it, which is why the field names are Czech:
 *    cenik:  [{ nazev, ikona, polozky: [{ nazev, popis?, stitek?, cena, skryto?, tabule? }] }]
 *    tabule: { datum, poznamka, polozky: [{ nazev, popis?, cena }] }
 */

/**
 * @typedef {{ nazev: string, popis?: string, stitek?: string, cena: number, skryto?: boolean, tabule?: boolean }} MenuItem
 * @typedef {{ nazev: string, ikona?: string, polozky: MenuItem[] }} MenuCategory
 * @typedef {{ nazev: string, popis?: string, cena: number }} BoardItem
 * @typedef {{ datum?: string, poznamka?: string, polozky: BoardItem[] }} Board
 */

/**
 * @param {unknown} menu
 * @returns {Map<string, boolean>} web name → visible on the website
 */
const readMenuVisibility = (menu) => {
   /** @type {Map<string, boolean>} */
   const visibility = new Map();
   for (const category of Array.isArray(menu) ? menu : []) {
      for (const item of Array.isArray(category?.polozky) ? category.polozky : []) {
         if (typeof item?.nazev === 'string' && item.nazev.trim()) {
            visibility.set(item.nazev.trim(), !item.skryto);
         }
      }
   }
   return visibility;
};

/**
 * @template {{ nazev: string, cena: number }} T
 * @param {T[]} items
 * @param {Map<string, number>} priceByName
 * @returns {{ items: T[], changed: number }}
 */
const applyPrices = (items, priceByName) => {
   let changed = 0;
   const next = items.map((item) => {
      const price = priceByName.get(item?.nazev);
      if (price === undefined || Number(item.cena) === price) {
         return item;
      }
      changed += 1;
      return { ...item, cena: price };
   });
   return { items: next, changed };
};

/**
 * The daily board keeps its own copy of each price, so both are updated. Inputs are not
 * mutated.
 *
 * @param {{ menu: MenuCategory[], board: Board | null }} content
 * @param {Map<string, number>} priceByName web name → price from the POS
 * @returns {{ menu: MenuCategory[], board: Board | null, changed: number }}
 */
const applyPosPrices = ({ menu, board }, priceByName) => {
   let changed = 0;
   const nextMenu = menu.map((category) => {
      const result = applyPrices(category.polozky ?? [], priceByName);
      changed += result.changed;
      return result.changed > 0 ? { ...category, polozky: result.items } : category;
   });

   let nextBoard = board;
   if (board && Array.isArray(board.polozky)) {
      const result = applyPrices(board.polozky, priceByName);
      changed += result.changed;
      if (result.changed > 0) {
         nextBoard = { ...board, polozky: result.items };
      }
   }
   return { menu: nextMenu, board: nextBoard, changed };
};

/**
 * The website shows the weight under the name: "Žitný chléb KVAS 600 g" → "Žitný chléb KVAS"
 * + "600 g".
 *
 * @param {string} posName
 * @returns {{ name: string, description: string }}
 */
const splitPosName = (posName) => {
   const match = /^(.*?)\s+(\d+(?:[.,]\d+)?\s?(?:g|kg|ks))$/i.exec(posName.trim());
   return match
      ? { name: match[1], description: match[2] }
      : { name: posName.trim(), description: '' };
};

module.exports = { readMenuVisibility, applyPosPrices, splitPosName };

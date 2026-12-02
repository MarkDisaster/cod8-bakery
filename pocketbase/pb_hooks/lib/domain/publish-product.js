// @ts-check
/**
 * The website has two places: the "Dnes pečeme" board (`tabule.polozky`, its own list) and
 * the permanent price list "Stálá nabídka" (`cenik`, items with `skryto` are not shown).
 * Every item still lives in some price-list category, because that is where the offer
 * editor keeps it and its flags; an item only on the board is stored there hidden.
 */

/**
 * @typedef {import('./menu.js').MenuCategory} MenuCategory
 * @typedef {import('./menu.js').Board} Board
 * @typedef {import('./menu.js').BoardItem} BoardItem
 * @typedef {{ category: string, onMenu: boolean, onBoard: boolean }} PublishChoice
 * @typedef {'chooseWhere' | 'chooseCategory' | 'noCategory'} PublishError
 */

/**
 * "Stálá nabídka" needs one of the website's categories; an item only for the board goes to
 * its POS group when the website has a category of that name, otherwise to the first category.
 *
 * @param {unknown} body request body `{ category, onMenu, onBoard }`
 * @param {string[]} categoryNames the website's categories in order
 * @param {string} posCategory the item's sales group in the POS
 * @returns {{ ok: true, choice: PublishChoice } | { ok: false, error: PublishError }}
 */
const resolvePublishChoice = (body, categoryNames, posCategory) => {
   const input = /** @type {Record<string, unknown>} */ (
      body && typeof body === 'object' ? body : {}
   );
   const onMenu = input.onMenu === true;
   const onBoard = input.onBoard === true;
   if (!onMenu && !onBoard) {
      return { ok: false, error: 'chooseWhere' };
   }
   if (onMenu) {
      const category = typeof input.category === 'string' ? input.category : '';
      return categoryNames.includes(category)
         ? { ok: true, choice: { category, onMenu, onBoard } }
         : { ok: false, error: 'chooseCategory' };
   }
   const category = categoryNames.includes(posCategory) ? posCategory : categoryNames[0];
   return category
      ? { ok: true, choice: { category, onMenu, onBoard } }
      : { ok: false, error: 'noCategory' };
};

/**
 * Web names identify items across the price list, the board and the products, so a
 * name already on the website gets a number.
 *
 * @param {string} name
 * @param {MenuCategory[]} menu
 */
const uniqueWebName = (name, menu) => {
   const taken = new Set(
      menu.flatMap((category) => (category.polozky ?? []).map((item) => item.nazev)),
   );
   let webName = name;
   for (let suffix = 2; taken.has(webName); suffix += 1) {
      webName = `${name} (${suffix})`;
   }
   return webName;
};

/**
 * The board keeps its own copy of each item (that is what the website renders), so an item
 * for the board is appended there too. Inputs are not mutated.
 *
 * @param {{ menu: MenuCategory[], board: Board | null }} content
 * @param {BoardItem} item web name, optional description and price
 * @param {PublishChoice} choice
 * @returns {{ menu: MenuCategory[], board: Board | null }}
 */
const addPublishedItem = ({ menu, board }, item, choice) => {
   const targetIndex = menu.findIndex((category) => category.nazev === choice.category);
   const entry = {
      ...item,
      ...(choice.onMenu ? {} : { skryto: true }),
      ...(choice.onBoard ? { tabule: true } : {}),
   };
   const nextMenu = menu.map((category, index) =>
      index === targetIndex
         ? { ...category, polozky: [...(category.polozky ?? []), entry] }
         : category,
   );
   const nextBoard = choice.onBoard
      ? {
           ...(board ?? { datum: '', poznamka: '' }),
           polozky: [...(board?.polozky ?? []), item],
        }
      : board;
   return { menu: nextMenu, board: nextBoard };
};

module.exports = { resolvePublishChoice, uniqueWebName, addPublishedItem };

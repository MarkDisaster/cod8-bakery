// @ts-check
/**
 * The default day ("Výchozí plán"): the quotas a baking day has until it gets its own sale
 * day — staff save it in Plán pečení, or the first order creates it with a copy of the default
 * quotas (place-order.js). From then on the day keeps its own numbers, so changing the default
 * never moves pieces customers already count on.
 */

const { addDays } = require('./czech-holidays.js');
const { SEARCH_DAYS } = require('./upcoming-days.js');

/** @typedef {import('./capacity.js').Quota} Quota */

/** Prague wall-clock time on the day before pickup — dough for rye bread proves overnight. */
const DEFAULT_DEADLINE_TIME = '17:00';

/**
 * A whole, non-negative number of pieces; anything else counts as 0 ("not baked").
 *
 * @param {unknown} value
 */
const toPieceCount = (value) => Math.max(0, Math.floor(Number(value) || 0));

/**
 * One entry per product; products neither pre-ordered nor baked for the counter are left out.
 *
 * @param {unknown} input `[{ productId, preorderLimit, counterExtra }]`
 * @returns {Quota[]}
 */
const toDefaultQuotas = (input) => {
   /** @type {Map<string, Quota>} */
   const byProduct = new Map();
   for (const entry of Array.isArray(input) ? input : []) {
      const productId = typeof entry?.productId === 'string' ? entry.productId : '';
      const preorderLimit = toPieceCount(entry?.preorderLimit);
      const counterExtra = toPieceCount(entry?.counterExtra);
      if (productId && (preorderLimit > 0 || counterExtra > 0)) {
         byProduct.set(productId, { productId, preorderLimit, counterExtra });
      }
   }
   return [...byProduct.values()];
};

/**
 * @param {string} stored JSON; unset or unreadable means there is no default day
 * @returns {Quota[]}
 */
const parseDefaultQuotas = (stored) => {
   try {
      return toDefaultQuotas(stored ? JSON.parse(stored) : null);
   } catch {
      return [];
   }
};

/**
 * Whether a date without its own sale day follows the default day:
 *    - from today on — the past is not planned;
 *    - only on a day the shop is open: a weekend or holiday is baked when staff set it up;
 *    - for customers only as far ahead as the website looks for baking days, so the public
 *      form cannot create days years ahead. Staff record phone orders for any later date.
 *
 * @param {string} isoDate "YYYY-MM-DD"
 * @param {{ today: string, isStaff: boolean, shopClosed: boolean }} context `today` in Prague
 */
const followsDefaultDay = (isoDate, { today, isStaff, shopClosed }) =>
   !shopClosed && isoDate >= today && (isStaff || isoDate <= addDays(today, SEARCH_DAYS - 1));

module.exports = {
   DEFAULT_DEADLINE_TIME,
   toPieceCount,
   toDefaultQuotas,
   parseDefaultQuotas,
   followsDefaultDay,
};

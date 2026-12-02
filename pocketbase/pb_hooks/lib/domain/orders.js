// @ts-check
/** Pure functions without PocketBase APIs, so they run both in goja and in Node tests. */

const { CS } = require('../i18n/cs.js');

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** Client-generated idempotency key (UUID or similar URL-safe token). */
const CLIENT_KEY_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
/**
 * Aligned with what PocketBase's `email` field accepts (ASCII local part, dotted domain), so
 * an address accepted here is never refused later by the database.
 */
const EMAIL_PATTERN =
   /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

const ORDER_LIMITS = Object.freeze({
   NAME_MIN_LENGTH: 2,
   NAME_MAX_LENGTH: 100,
   NOTE_MAX_LENGTH: 500,
   /** RFC 5321 limit of a forward path. */
   EMAIL_MAX_LENGTH: 254,
   MAX_PIECES_PER_LINE: 100,
   /** Larger orders are a phone call, not a web form — protects the daily quota. */
   MAX_PIECES_PER_ORDER: 300,
});

/**
 * @param {unknown} value
 * @returns {value is string}
 */
const isIsoDate = (value) => {
   if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value)) {
      return false;
   }
   const date = new Date(`${value}T00:00:00Z`);
   return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

/**
 * To E.164, so the same customer is always stored the same way:
 * "603 785 009", "+420 603-785-009", "00420603785009" → "+420603785009".
 *
 * @param {unknown} input
 * @returns {string | null}
 */
const normalizePhone = (input) => {
   if (typeof input !== 'string') {
      return null;
   }
   let phone = input.replace(/[\s\-()./]/g, '');
   if (phone.startsWith('00')) {
      phone = `+${phone.slice(2)}`;
   }
   if (/^\d{9}$/.test(phone)) {
      phone = `+420${phone}`;
   }
   return /^\+\d{9,15}$/.test(phone) ? phone : null;
};

/**
 * @typedef {{ productId: string, quantity: number }} OrderLine
 * @typedef {{
 *    date: string,
 *    pickupWindow: string,
 *    customerName: string,
 *    phone: string,
 *    email: string,
 *    note: string,
 *    lines: OrderLine[],
 *    clientKey: string,
 * }} OrderInput
 * @typedef {{
 *    ok: false,
 *    errors: string[],
 *    fieldErrors: Partial<Record<'pickupWindow' | 'customerName' | 'phone' | 'email', string>>,
 * }} OrderInvalid
 * @typedef {{ ok: true, value: OrderInput } | OrderInvalid} OrderValidation
 */

/**
 * Lines for the same product are merged and zero quantities dropped, so the rest of the
 * system sees one line per product.
 *
 * @param {any} raw
 * @param {{ isPickupWindowId: (id: unknown) => boolean }} deps
 * @returns {OrderValidation}
 */
const validateOrderInput = (raw, { isPickupWindowId }) => {
   const input = raw ?? {};
   /** @type {string[]} */
   const errors = [];
   /** @type {OrderInvalid['fieldErrors']} */
   const fieldErrors = {};

   const customerName = typeof input.customerName === 'string' ? input.customerName.trim() : '';
   const phone = normalizePhone(input.phone);
   // Optional: empty means the customer wants no confirmation e-mail.
   const email = typeof input.email === 'string' ? input.email.trim() : '';
   const note =
      typeof input.note === 'string'
         ? input.note.trim().slice(0, ORDER_LIMITS.NOTE_MAX_LENGTH)
         : '';
   const clientKey = typeof input.clientKey === 'string' ? input.clientKey : '';

   if (!isIsoDate(input.date)) {
      errors.push(CS.order.invalidDate);
   }
   if (!isPickupWindowId(input.pickupWindow)) {
      fieldErrors.pickupWindow = CS.order.invalidWindow;
   }
   if (
      customerName.length < ORDER_LIMITS.NAME_MIN_LENGTH ||
      customerName.length > ORDER_LIMITS.NAME_MAX_LENGTH
   ) {
      fieldErrors.customerName = CS.order.invalidName;
   }
   if (!phone) {
      fieldErrors.phone = CS.order.invalidPhone;
   }
   if (email && (email.length > ORDER_LIMITS.EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email))) {
      fieldErrors.email = CS.order.invalidEmail;
   }
   if (!CLIENT_KEY_PATTERN.test(clientKey)) {
      errors.push(CS.order.invalidClientKey);
   }

   /** @type {Map<string, number>} */
   const piecesByProduct = new Map();
   for (const line of Array.isArray(input.lines) ? input.lines : []) {
      const productId = typeof line?.productId === 'string' ? line.productId : '';
      const quantity = line?.quantity;
      if (!productId) {
         errors.push(CS.order.invalidItem);
         continue;
      }
      if (
         typeof quantity !== 'number' ||
         !Number.isInteger(quantity) ||
         quantity < 0 ||
         quantity > ORDER_LIMITS.MAX_PIECES_PER_LINE
      ) {
         errors.push(CS.order.invalidQuantity);
         continue;
      }
      if (quantity > 0) {
         piecesByProduct.set(productId, (piecesByProduct.get(productId) ?? 0) + quantity);
      }
   }

   const lines = [...piecesByProduct].map(([productId, quantity]) => ({ productId, quantity }));
   const totalPieces = lines.reduce((sum, line) => sum + line.quantity, 0);
   if (lines.length === 0) {
      errors.push(CS.order.empty);
   }
   if (totalPieces > ORDER_LIMITS.MAX_PIECES_PER_ORDER) {
      errors.push(CS.order.tooLarge);
   }

   errors.push(...Object.values(fieldErrors));
   if (errors.length > 0) {
      return { ok: false, errors: [...new Set(errors)], fieldErrors };
   }
   return {
      ok: true,
      value: {
         date: input.date,
         pickupWindow: input.pickupWindow,
         customerName,
         phone: /** @type {string} */ (phone),
         email,
         note,
         lines,
         clientKey,
      },
   };
};

/**
 * An idempotency key may only be replayed with the same content; anything else is a new
 * order and needs a new key.
 *
 * @param {Omit<OrderInput, 'clientKey'>} a
 * @param {Omit<OrderInput, 'clientKey'>} b
 */
const isSameOrder = (a, b) => {
   /** @param {OrderLine[]} lines */
   const linesKey = (lines) =>
      [...lines]
         .sort((x, y) => x.productId.localeCompare(y.productId))
         .map((line) => `${line.productId}:${line.quantity}`)
         .join(',');
   return (
      a.date === b.date &&
      a.pickupWindow === b.pickupWindow &&
      a.customerName === b.customerName &&
      a.phone === b.phone &&
      a.email === b.email &&
      a.note === b.note &&
      linesKey(a.lines) === linesKey(b.lines)
   );
};

/**
 * Sequence part of an order number ("1201-07" → 7); 0 for anything else.
 *
 * @param {string} number
 */
const parseOrderSequence = (number) => {
   const match = /^\d{4}-(\d+)$/.exec(number);
   return match ? Number(match[1]) : 0;
};

/**
 * Unique per pickup day and short enough to be read out at the counter: "1201-07".
 *
 * @param {string} isoDate
 * @param {number} sequence 1-based position of the order within the day
 */
const formatOrderNumber = (isoDate, sequence) =>
   `${isoDate.slice(5).replace('-', '')}-${String(sequence).padStart(2, '0')}`;

module.exports = {
   ORDER_LIMITS,
   isIsoDate,
   normalizePhone,
   validateOrderInput,
   isSameOrder,
   parseOrderSequence,
   formatOrderNumber,
};

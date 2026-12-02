/**
 * `pattern` for phone inputs: the same rule the server applies (`normalizePhone` in
 * pocketbase/pb_hooks/lib/domain/orders.js), checked against it in phone.test.ts. Browsers
 * compile `pattern` with the `v` flag, hence the escapes inside the class.
 */
const SEPARATORS = String.raw`[\s\-\(\)\.\/]*`;

export const PHONE_PATTERN = `${SEPARATORS}(?:(?:\\+|00)${SEPARATORS}(?:\\d${SEPARATORS}){9,15}|(?:\\d${SEPARATORS}){9})`;

/** "+420600111222" → "+420 600 111 222" (stored normalized, shown readable) */
export const formatPhone = (phone: string) =>
   phone.replace(/^(\+\d{3})(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4');

/** SHA-256 of the value's JSON as hex: tells whether two values are the same without keeping them. */
export const fingerprintOf = async (value: unknown) => {
   const bytes = new TextEncoder().encode(JSON.stringify(value));
   const digest = await crypto.subtle.digest('SHA-256', bytes);
   return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

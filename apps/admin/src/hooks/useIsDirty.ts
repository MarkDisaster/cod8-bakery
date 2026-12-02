import { useState } from 'preact/hooks';

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
   typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Structural equality of JSON-like values (primitives, arrays, plain objects). A key set to
 * `undefined` equals a missing key, as neither ends up in the saved JSON.
 */
export const isDeepEqual = (a: unknown, b: unknown): boolean => {
   if (Object.is(a, b)) {
      return true;
   }
   if (Array.isArray(a) && Array.isArray(b)) {
      return a.length === b.length && a.every((item, index) => isDeepEqual(item, b[index]));
   }
   if (isPlainObject(a) && isPlainObject(b)) {
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      return [...keys].every((key) => isDeepEqual(a[key], b[key]));
   }
   return false;
};

/**
 * Whether `values` differ from what they were on the first render. Derived on every render, so
 * changing a value back makes the form clean again; forms remount with fresh data after a save,
 * which resets the baseline.
 */
export const useIsDirty = <T>(values: T): boolean => {
   const [defaultValues] = useState(values);
   return !isDeepEqual(values, defaultValues);
};

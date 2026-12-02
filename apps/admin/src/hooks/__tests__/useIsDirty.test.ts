import { describe, expect, it } from 'vitest';

import { isDeepEqual } from '@/hooks/useIsDirty';

describe('isDeepEqual', () => {
   it('compares nested objects and arrays structurally', () => {
      const saved = { note: 'x', quotas: [{ productId: 'a', preorderLimit: 3 }] };
      expect(
         isDeepEqual(saved, { note: 'x', quotas: [{ productId: 'a', preorderLimit: 3 }] }),
      ).toBe(true);
      expect(
         isDeepEqual(saved, { note: 'x', quotas: [{ productId: 'a', preorderLimit: 4 }] }),
      ).toBe(false);
      expect(isDeepEqual(saved, { note: 'x', quotas: [] })).toBe(false);
   });

   it('ignores key order', () => {
      expect(isDeepEqual({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
   });

   it('treats an undefined key as missing', () => {
      expect(isDeepEqual({ a: 1, b: undefined }, { a: 1 })).toBe(true);
      expect(isDeepEqual({ a: 1, b: false }, { a: 1 })).toBe(false);
   });

   it('tells an array from an object', () => {
      expect(isDeepEqual([], {})).toBe(false);
   });
});

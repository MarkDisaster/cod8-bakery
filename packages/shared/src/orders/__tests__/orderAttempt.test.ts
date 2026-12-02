import { describe, expect, it } from 'vitest';

import { nextOrderAttempt } from '../orderAttempt';

const ORDER = { date: '2026-12-02', lines: [{ productId: 'p1', quantity: 2 }] };

describe('nextOrderAttempt', () => {
   it('reuses the key when the same order is sent again', () => {
      const first = nextOrderAttempt(ORDER, null);
      expect(nextOrderAttempt({ ...ORDER }, first)).toBe(first);
   });

   it('creates a new key when the order changed', () => {
      const first = nextOrderAttempt(ORDER, null);
      const changed = nextOrderAttempt({ ...ORDER, date: '2026-12-03' }, first);
      expect(changed.clientKey).not.toBe(first.clientKey);
   });
});

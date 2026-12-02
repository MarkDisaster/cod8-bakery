import { describe, expect, it } from 'vitest';

import {
   isSameOrder,
   normalizePhone,
   validateOrderInput,
} from '../../pocketbase/pb_hooks/lib/domain/orders.js';
import { isPickupWindowId } from '../../pocketbase/pb_hooks/lib/domain/pickup-windows.js';

const VALID_INPUT = Object.freeze({
   date: '2026-12-01',
   pickupWindow: '07-09',
   customerName: ' Jana Nováková ',
   phone: '600123456',
   clientKey: 'a1b2c3d4e5f6g7h8i9j0',
   lines: [{ productId: 'rye', quantity: 2 }],
});

const validate = (overrides: Record<string, unknown>) =>
   validateOrderInput({ ...VALID_INPUT, ...overrides }, { isPickupWindowId });

describe('normalizePhone', () => {
   it('normalises Czech formats to E.164', () => {
      expect(normalizePhone('600 123 456')).toBe('+420600123456');
      expect(normalizePhone('+420 600-123-456')).toBe('+420600123456');
      expect(normalizePhone('00420600123456')).toBe('+420600123456');
      expect(normalizePhone('+421905123456')).toBe('+421905123456');
   });

   it('rejects nonsense', () => {
      expect(normalizePhone('12345')).toBe(null);
      expect(normalizePhone(undefined)).toBe(null);
   });
});

describe('validateOrderInput', () => {
   it('returns normalised input', () => {
      expect(validate({})).toMatchObject({
         ok: true,
         value: { customerName: 'Jana Nováková', phone: '+420600123456' },
      });
   });

   it('merges lines of the same product and drops zero quantities', () => {
      const result = validate({
         lines: [
            { productId: 'rye', quantity: 2 },
            { productId: 'rye', quantity: 1 },
            { productId: 'roll', quantity: 0 },
         ],
      });
      expect(result).toMatchObject({ value: { lines: [{ productId: 'rye', quantity: 3 }] } });
   });

   it('rejects an empty order and invalid quantities', () => {
      const result = validate({
         lines: [
            { productId: 'rye', quantity: -1 },
            { productId: 'roll', quantity: 1.5 },
            { productId: 'bun', quantity: '5' },
         ],
      });
      expect(result).toMatchObject({
         ok: false,
         errors: expect.arrayContaining(['Objednávka je prázdná.', 'Neplatný počet kusů.']),
      });
   });

   it('requires a known pickup window', () => {
      expect(validate({ pickupWindow: '13-15' }).ok).toBe(false);
      expect(validate({ pickupWindow: '09-11' })).toMatchObject({
         value: { pickupWindow: '09-11' },
      });
   });

   it('takes an optional e-mail, refusing one that cannot be an address', () => {
      expect(validate({ email: '  ' })).toMatchObject({ ok: true, value: { email: '' } });
      expect(validate({ email: ' jana@seznam.cz ' })).toMatchObject({
         value: { email: 'jana@seznam.cz' },
      });
      expect(validate({ email: 'jana@seznam' })).toMatchObject({
         ok: false,
         fieldErrors: { email: expect.any(String) },
      });
   });

   it('requires an idempotency key', () => {
      expect(validate({ clientKey: 'short' }).ok).toBe(false);
   });

   it('rejects orders that are too large for the web form', () => {
      const result = validate({
         lines: [
            { productId: 'a', quantity: 100 },
            { productId: 'b', quantity: 100 },
            { productId: 'c', quantity: 100 },
            { productId: 'd', quantity: 1 },
         ],
      });
      expect(result.ok).toBe(false);
   });
});

describe('isSameOrder', () => {
   const valid = validate({});
   if (!valid.ok) {
      throw new Error('VALID_INPUT must pass validation');
   }
   const order = {
      ...valid.value,
      lines: [
         { productId: 'rye', quantity: 2 },
         { productId: 'roll', quantity: 4 },
      ],
   };

   it('accepts a replay that lists the same lines in another order', () => {
      expect(isSameOrder(order, { ...order, lines: [...order.lines].reverse() })).toBe(true);
   });

   it('refuses a replayed key once the cart changed', () => {
      const changed = { ...order, lines: [{ productId: 'rye', quantity: 3 }] };
      expect(isSameOrder(order, changed)).toBe(false);
   });
});

import { describe, expect, it } from 'vitest';

import {
   followsDefaultDay,
   parseDefaultQuotas,
   toDefaultQuotas,
} from '../../pocketbase/pb_hooks/lib/domain/default-day.js';

describe('toDefaultQuotas', () => {
   it('keeps one entry per product with whole, non-negative counts', () => {
      expect(
         toDefaultQuotas([
            { productId: 'bread', preorderLimit: 10, counterExtra: 30 },
            { productId: 'roll', preorderLimit: '50', counterExtra: 2.9 },
            { productId: 'bread', preorderLimit: 12, counterExtra: 30 },
         ]),
      ).toEqual([
         { productId: 'bread', preorderLimit: 12, counterExtra: 30 },
         { productId: 'roll', preorderLimit: 50, counterExtra: 2 },
      ]);
   });

   it('leaves out products that are not baked and entries it cannot read', () => {
      expect(
         toDefaultQuotas([
            { productId: 'cake', preorderLimit: 0, counterExtra: 0 },
            { productId: 'pie', preorderLimit: -5, counterExtra: 'many' },
            { preorderLimit: 5 },
            null,
         ]),
      ).toEqual([]);
      expect(toDefaultQuotas({ bread: 10 })).toEqual([]);
   });

   it('keeps a product baked only for the counter', () => {
      expect(toDefaultQuotas([{ productId: 'roll', counterExtra: 200 }])).toEqual([
         { productId: 'roll', preorderLimit: 0, counterExtra: 200 },
      ]);
   });
});

describe('parseDefaultQuotas', () => {
   it('means no default day when the setting is unset or unreadable', () => {
      expect(parseDefaultQuotas('')).toEqual([]);
      expect(parseDefaultQuotas('{not json')).toEqual([]);
   });
});

describe('followsDefaultDay', () => {
   // Tuesday 1 December 2026; the website looks 14 days ahead, up to Monday 14 December.
   const today = '2026-12-01';
   const customer = { today, isStaff: false, shopClosed: false };
   const staff = { today, isStaff: true, shopClosed: false };

   it('plans today and the days the website looks ahead, not the past', () => {
      expect(followsDefaultDay('2026-11-30', customer)).toBe(false);
      expect(followsDefaultDay('2026-12-01', customer)).toBe(true);
      expect(followsDefaultDay('2026-12-14', customer)).toBe(true);
   });

   it('does not let the public form reach further ahead, but staff may', () => {
      expect(followsDefaultDay('2026-12-15', customer)).toBe(false);
      expect(followsDefaultDay('2026-12-24', staff)).toBe(true);
      expect(followsDefaultDay('2026-11-30', staff)).toBe(false);
   });

   it('leaves a day the shop is closed to be set up by hand', () => {
      expect(followsDefaultDay('2026-12-05', { ...customer, shopClosed: true })).toBe(false);
      expect(followsDefaultDay('2026-12-05', { ...staff, shopClosed: true })).toBe(false);
   });
});

import { describe, expect, it } from 'vitest';

import {
   computeAvailability,
   findCapacityProblems,
   getDayStatus,
} from '../../pocketbase/pb_hooks/lib/domain/capacity.js';
import { PICKUP_WINDOWS } from '../../pocketbase/pb_hooks/lib/domain/pickup-windows.js';
import { buildProductionSheet } from '../../pocketbase/pb_hooks/lib/domain/production.js';

describe('getDayStatus', () => {
   const day = { closed: false, orderDeadline: '2026-11-30T16:00:00.000Z' };
   const before = new Date('2026-11-30T15:59:00Z');
   const after = new Date('2026-11-30T16:00:00Z');

   it('closes for customers at the deadline', () => {
      expect(getDayStatus(day, before, { isStaff: false }).open).toBe(true);
      expect(getDayStatus(day, after, { isStaff: false }).open).toBe(false);
   });

   it('lets staff record phone orders after the deadline', () => {
      expect(getDayStatus(day, after, { isStaff: true }).open).toBe(true);
   });

   it('is closed for closed and unknown days', () => {
      expect(
         getDayStatus({ closed: true, orderDeadline: '' }, before, { isStaff: true }).open,
      ).toBe(false);
      expect(getDayStatus(null, before, { isStaff: true }).open).toBe(false);
   });
});

describe('findCapacityProblems', () => {
   const availability = computeAvailability(
      [
         { productId: 'bread', preorderLimit: 30, counterExtra: 30 },
         { productId: 'roll', preorderLimit: 10, counterExtra: 0 },
         { productId: 'cake', preorderLimit: 0, counterExtra: 0 },
      ],
      new Map([
         ['bread', 28],
         ['roll', 10],
      ]),
   );
   const names: Record<string, string> = {
      bread: 'Chléb',
      roll: 'Rohlík',
      cake: 'Koláč',
      strudel: 'Štrúdl',
   };
   const nameOf = (id: string) => names[id];

   it('accepts what fits', () => {
      expect(
         findCapacityProblems([{ productId: 'bread', quantity: 2 }], availability, nameOf),
      ).toEqual([]);
   });

   it('explains what does not fit', () => {
      expect(
         findCapacityProblems([{ productId: 'bread', quantity: 3 }], availability, nameOf),
      ).toEqual(['Chléb: zbývá už jen 2 ks.']);
      expect(
         findCapacityProblems([{ productId: 'roll', quantity: 1 }], availability, nameOf),
      ).toEqual(['Rohlík: vyprodáno.']);
      expect(
         findCapacityProblems(
            [
               { productId: 'cake', quantity: 1 },
               { productId: 'strudel', quantity: 1 },
            ],
            availability,
            nameOf,
         ),
      ).toEqual([
         'Koláč: na tento den se nedá objednat.',
         'Štrúdl: na tento den se nedá objednat.',
      ]);
   });
});

describe('buildProductionSheet', () => {
   const products = [
      { id: 'bread', name: 'Chléb', category: 'Chléb' },
      { id: 'roll', name: 'Rohlík', category: 'Pečivo' },
      { id: 'cake', name: 'Koláč', category: 'Koláče' },
   ];

   it('adds the counter extra and splits orders by pickup window', () => {
      const rows = buildProductionSheet(
         products,
         [
            { productId: 'bread', counterExtra: 30 },
            { productId: 'roll', counterExtra: 200 },
         ],
         new Map([
            ['bread', new Map([['07-09', 12]])],
            [
               'roll',
               new Map([
                  ['07-09', 40],
                  ['11-13', 25],
               ]),
            ],
         ]),
         PICKUP_WINDOWS,
      );

      expect(rows.length, 'products without quota or orders are skipped').toBe(2);
      expect(rows[1]).toEqual({
         productId: 'roll',
         name: 'Rohlík',
         category: 'Pečivo',
         ordered: 65,
         counterExtra: 200,
         total: 265,
         byPickupWindow: { '07-09': 40, '09-11': 0, '11-13': 25 },
      });
   });
});

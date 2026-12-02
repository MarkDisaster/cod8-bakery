import type { Availability, OrderableProduct } from '@lembas/shared/api/types';
import { describe, expect, it } from 'vitest';

import { reconcileCart, selectCartLines } from '@/store/appStore';

const product = (productId: string, remaining: number, price = 10): OrderableProduct => ({
   productId,
   webName: productId,
   price,
   remaining,
});

const availabilityOf = (products: OrderableProduct[]): Availability => ({
   date: '2026-12-02',
   isOpen: true,
   closedReason: '',
   reason: '',
   hours: { closed: false, opens: '07:00', closes: '13:00' },
   pickupWindows: [],
   products,
   counterOnly: [],
});

describe('reconcileCart', () => {
   it('caps quantities at what is left after other customers ordered', () => {
      const availability = availabilityOf([product('rohlik', 3), product('makovka', 10)]);

      expect(reconcileCart({ rohlik: 5, makovka: 2 }, availability)).toEqual({
         rohlik: 3,
         makovka: 2,
      });
   });

   it('drops sold-out products and products no longer offered for the day', () => {
      const availability = availabilityOf([product('rohlik', 0), product('makovka', 4)]);

      expect(reconcileCart({ rohlik: 2, kolac: 1, makovka: 1 }, availability)).toEqual({
         makovka: 1,
      });
   });
});

describe('selectCartLines', () => {
   it('joins the cart with the offer, in the order of the offer, skipping unknown products', () => {
      const rohlik = product('rohlik', 10, 4);
      const makovka = product('makovka', 10, 6);
      const availability = availabilityOf([rohlik, makovka]);
      const cart = { makovka: 2, kolac: 1, rohlik: 3 };

      expect(selectCartLines(availability, cart)).toEqual([
         { product: rohlik, quantity: 3 },
         { product: makovka, quantity: 2 },
      ]);
   });

   it('is empty until the day offer is loaded', () => {
      expect(selectCartLines(null, { rohlik: 1 })).toEqual([]);
   });
});

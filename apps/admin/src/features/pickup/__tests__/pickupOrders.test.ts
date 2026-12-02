import { describe, expect, it } from 'vitest';

import type { PickupOrder } from '@/api/types';
import {
   matchesQuery,
   normalizeSearchText,
   visibleOrders,
} from '@/features/pickup/utils/pickupOrders';

const order: PickupOrder = {
   id: 'o1',
   number: '1202-08',
   customerName: 'Jana Nováková',
   phone: '+420600111222',
   note: '',
   pickupWindow: '07-09',
   status: 'pending',
   source: 'web',
   items: [
      { productId: 'a', name: 'Moravský koláč', quantity: 3, price: 40 },
      { productId: 'b', name: 'Rohlík', quantity: 2, price: 6 },
   ],
};

/** The search as the pickup screen runs it: the typed text is normalized first. */
const finds = (typed: string) => matchesQuery(order, normalizeSearchText(typed));

describe('matchesQuery', () => {
   it('finds an order by its exact total, with or without the currency', () => {
      expect(finds('132')).toBe(true);
      expect(finds('132 Kč')).toBe(true);
      expect(finds('132,-')).toBe(true);
   });

   it('does not match a different amount', () => {
      expect(finds('130')).toBe(false);
   });

   it('finds a name typed without diacritics or in another case', () => {
      expect(finds('novakova')).toBe(true);
      expect(finds('NOVÁK')).toBe(true);
      expect(finds('Jana Nováková')).toBe(true);
      expect(finds('novotna')).toBe(false);
   });

   it('finds a phone number however its digits are grouped', () => {
      expect(finds('600 111 222')).toBe(true);
      expect(finds('600-111')).toBe(true);
      expect(finds('+420 600')).toBe(true);
      expect(finds('600 111 223')).toBe(false);
   });

   it('finds an order by its number', () => {
      expect(finds('1202-08')).toBe(true);
   });

   it('matches every order while nothing is typed, but not for a phone separator alone', () => {
      expect(finds('  ')).toBe(true);
      expect(finds('(')).toBe(false);
   });
});

describe('visibleOrders', () => {
   const orders: PickupOrder[] = [
      { ...order, id: 'done', customerName: 'Adam Bílý', status: 'picked_up' },
      { ...order, id: 'late', customerName: 'Petr Dvořák', pickupWindow: '11-13' },
      { ...order, id: 'early', customerName: 'Šárka Čermáková' },
   ];
   const ids = (shown: PickupOrder[]) => shown.map((shown_) => shown_.id);

   it('lists waiting orders first, by pickup window, handed-out ones last', () => {
      expect(ids(visibleOrders(orders, null, ''))).toEqual(['early', 'late', 'done']);
   });

   it('shows one pickup window only, whatever the status', () => {
      expect(ids(visibleOrders(orders, '07-09', ''))).toEqual(['early', 'done']);
      expect(ids(visibleOrders(orders, '09-11', ''))).toEqual([]);
   });

   it('searches within the chosen window', () => {
      expect(ids(visibleOrders(orders, '07-09', 'cermakova'))).toEqual(['early']);
      expect(ids(visibleOrders(orders, '11-13', 'cermakova'))).toEqual([]);
   });
});

import { describe, expect, it } from 'vitest';

import type { DayProduct } from '@/api/types';
import { OTHER_CATEGORY } from '@/constants/categories';
import {
   cartLines,
   groupByCategory,
   linesTotal,
   piecesFromText,
   piecesLeftToAdd,
   setPieces,
   withCategories,
   withinStock,
} from '@/features/new-order/utils/orderState';

const RYE = { productId: 'rye', webName: 'Žitný chléb', price: 70, remaining: 3 };
const ROLL = { productId: 'roll', webName: 'Rohlík', price: 6, remaining: 40 };
const CAKE = { productId: 'cake', webName: 'Koláč', price: 25, remaining: 0 };

const dayProduct = (productId: string, category: string): DayProduct => ({
   productId,
   name: productId,
   category,
   price: 0,
   preorderLimit: 0,
   counterExtra: 0,
   ordered: 0,
});

const products = withCategories(
   [ROLL, CAKE, RYE],
   [dayProduct('rye', 'Chléb'), dayProduct('roll', 'Běžné pečivo'), dayProduct('cake', '')],
);

describe('groupByCategory', () => {
   it('keeps the products’ order and puts products without a category last, under „Ostatní“', () => {
      expect(
         groupByCategory(products).map(({ name, products: items }) => [
            name,
            items.map((item) => item.productId),
         ]),
      ).toEqual([
         ['Běžné pečivo', ['roll']],
         ['Chléb', ['rye']],
         [OTHER_CATEGORY, ['cake']],
      ]);
   });
});

describe('cart', () => {
   it('never holds more than the day has left, counting pieces already in the order', () => {
      const cart = setPieces({ rye: 2 }, RYE, 7);

      expect(cart).toEqual({ rye: 3 });
      expect(piecesLeftToAdd(RYE, cart)).toBe(0);
   });

   it('drops a line set to zero and ignores sold-out products', () => {
      expect(setPieces({ rye: 2, roll: 1 }, RYE, 0)).toEqual({ roll: 1 });
      expect(setPieces({}, CAKE, 1)).toEqual({});
   });

   it('lists lines in the products’ order regardless of when they were added', () => {
      const cart = setPieces(setPieces({}, RYE, 1), ROLL, 4);
      const lines = cartLines(products, cart);

      expect(lines.map((line) => line.product.productId)).toEqual(['roll', 'rye']);
      expect(linesTotal(lines)).toBe(4 * 6 + 70);
   });
});

describe('piecesFromText', () => {
   it('reads a typed quantity, capped at what the day has left', () => {
      expect(piecesFromText('50', 60)).toBe(50);
      expect(piecesFromText('50', 12)).toBe(12);
   });

   it('leaves the order alone while the field holds no positive number', () => {
      expect(piecesFromText('', 10)).toBeNull();
      expect(piecesFromText('0', 10)).toBeNull();
      expect(piecesFromText('abc', 10)).toBeNull();
   });
});

describe('withinStock', () => {
   it('keeps what still fits after someone else took pieces, and drops what is gone', () => {
      const cart = { rye: 3, roll: 4, cake: 1 };
      const fresh = [
         { ...RYE, remaining: 1 },
         { ...ROLL, remaining: 10 },
         { ...CAKE, remaining: 0 },
      ];
      expect(withinStock(cart, fresh)).toEqual({ rye: 1, roll: 4 });
   });
});

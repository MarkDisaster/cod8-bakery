import { describe, expect, it } from 'vitest';

import {
   addPublishedItem,
   resolvePublishChoice,
   uniqueWebName,
} from '../../pocketbase/pb_hooks/lib/domain/publish-product.js';

const CATEGORIES = ['Chléb', 'Sladké pečivo'];
const SWEET = 'Sladké pečivo';
const VANOCKA = { nazev: 'Vánočka', popis: '500 g', cena: 180 };

describe('resolvePublishChoice', () => {
   it('refuses an item shown nowhere', () => {
      expect(resolvePublishChoice({ category: SWEET }, CATEGORIES, SWEET)).toEqual({
         ok: false,
         error: 'chooseWhere',
      });
      // Only real booleans count, so a sloppy client cannot publish by accident.
      expect(resolvePublishChoice({ onMenu: 'true' }, CATEGORIES, '').ok).toBe(false);
   });

   it('requires a website category for the price list', () => {
      expect(resolvePublishChoice({ onMenu: true, category: '' }, CATEGORIES, SWEET)).toEqual({
         ok: false,
         error: 'chooseCategory',
      });
      expect(
         resolvePublishChoice({ onMenu: true, category: 'Neexistuje' }, CATEGORIES, '').ok,
      ).toBe(false);
      expect(
         resolvePublishChoice({ onMenu: true, onBoard: true, category: SWEET }, CATEGORIES, ''),
      ).toEqual({ ok: true, choice: { category: SWEET, onMenu: true, onBoard: true } });
   });

   it('stores a board-only item in its POS group, or the first category when the web has none', () => {
      expect(resolvePublishChoice({ onBoard: true }, CATEGORIES, SWEET)).toEqual({
         ok: true,
         choice: { category: SWEET, onMenu: false, onBoard: true },
      });
      expect(resolvePublishChoice({ onBoard: true }, CATEGORIES, 'Vánoce')).toMatchObject({
         choice: { category: 'Chléb' },
      });
      expect(resolvePublishChoice({ onBoard: true }, [], SWEET)).toEqual({
         ok: false,
         error: 'noCategory',
      });
   });
});

describe('addPublishedItem', () => {
   const content = () => ({
      menu: [
         { nazev: 'Chléb', polozky: [{ nazev: 'Žitný chléb', cena: 70 }] },
         { nazev: SWEET, polozky: [] },
      ],
      board: { datum: '', poznamka: 'Pozor', polozky: [{ nazev: 'Žitný chléb', cena: 70 }] },
   });

   it('puts a board-only item on the board and hidden into its category', () => {
      const input = content();
      const next = addPublishedItem(input, VANOCKA, {
         category: SWEET,
         onMenu: false,
         onBoard: true,
      });
      expect(next.menu[1].polozky).toEqual([{ ...VANOCKA, skryto: true, tabule: true }]);
      expect(next.board?.polozky.map((item) => item.nazev)).toEqual(['Žitný chléb', 'Vánočka']);
      expect(next.board?.poznamka).toBe('Pozor');
      expect(input.menu[1].polozky, 'input stays untouched').toEqual([]);
   });

   it('adds a price-list-only item visible and leaves the board alone', () => {
      const input = content();
      const next = addPublishedItem(input, VANOCKA, {
         category: SWEET,
         onMenu: true,
         onBoard: false,
      });
      expect(next.menu[1].polozky).toEqual([VANOCKA]);
      expect(next.board).toBe(input.board);
   });

   it('starts a board when the website has none yet', () => {
      const next = addPublishedItem({ menu: content().menu, board: null }, VANOCKA, {
         category: SWEET,
         onMenu: true,
         onBoard: true,
      });
      expect(next.board).toEqual({ datum: '', poznamka: '', polozky: [VANOCKA] });
   });
});

describe('uniqueWebName', () => {
   it('numbers a name already on the website', () => {
      const menu = [{ nazev: 'Chléb', polozky: [{ nazev: 'Vánočka', cena: 1 }] }];
      expect(uniqueWebName('Vánočka', menu)).toBe('Vánočka (2)');
      expect(uniqueWebName('Mazanec', menu)).toBe('Mazanec');
   });
});

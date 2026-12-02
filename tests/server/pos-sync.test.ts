import { describe, expect, it } from 'vitest';

import { applyPosPrices } from '../../pocketbase/pb_hooks/lib/domain/menu.js';
import {
   looksLikeBrokenExport,
   parseShoptetExport,
   planPosSync,
} from '../../pocketbase/pb_hooks/lib/domain/pos-sync.js';

const EXPORT_XML = `<?xml version="1.0" encoding="utf-8"?>
<SHOP>
   <SHOPITEM><EXTERNAL_ID>6b0d681e</EXTERNAL_ID><NAME>Žitný chléb KVAS 600 g</NAME><CODE>bread-rye</CODE><EAN>2000000000015</EAN><PRICE>70</PRICE><VAT>12</VAT><CATEGORIES><CATEGORY id="7">Chléb</CATEGORY></CATEGORIES></SHOPITEM>
   <SHOPITEM><EXTERNAL_ID>aa11</EXTERNAL_ID><NAME>Chléb &amp; sůl</NAME><CODE></CODE><PRICE>55,5</PRICE><VAT>12</VAT></SHOPITEM>
   <SHOPITEM><EXTERNAL_ID></EXTERNAL_ID><NAME>Bez ID</NAME><PRICE>1</PRICE></SHOPITEM>
</SHOP>`;

describe('parseShoptetExport', () => {
   it('reads items with their POS sales group, decodes entities and skips incomplete ones', () => {
      expect(parseShoptetExport(EXPORT_XML)).toEqual([
         {
            posId: '6b0d681e',
            name: 'Žitný chléb KVAS 600 g',
            code: 'bread-rye',
            ean: '2000000000015',
            price: 70,
            vatRate: 12,
            category: 'Chléb',
         },
         {
            posId: 'aa11',
            name: 'Chléb & sůl',
            code: '',
            ean: '',
            price: 55.5,
            vatRate: 12,
            category: '',
         },
      ]);
   });

   it('copes with an empty export', () => {
      expect(parseShoptetExport('<SHOP></SHOP>')).toEqual([]);
      expect(parseShoptetExport(null)).toEqual([]);
   });
});

describe('planPosSync', () => {
   it('links by code on the first sync, then tracks price, new and missing items', () => {
      const products = [
         {
            id: 'p1',
            posId: '',
            posCode: 'bread-rye',
            name: 'Žitný chléb KVAS 600 g',
            price: 65,
            inPos: false,
            posCategory: '',
         },
         {
            id: 'p2',
            posId: 'zz',
            posCode: 'roll',
            name: 'Rohlík',
            price: 6,
            inPos: true,
            posCategory: '',
         },
      ];
      const plan = planPosSync(products, parseShoptetExport(EXPORT_XML));

      expect(plan.updates).toEqual([
         {
            id: 'p1',
            changes: { posId: '6b0d681e', price: 70, posCategory: 'Chléb', inPos: true },
         },
      ]);
      expect(plan.created.map((item) => item.name)).toEqual(['Chléb & sůl']);
      expect(plan.missing).toEqual(['p2']);
   });

   it('survives a rename in the POS (matched by ID, not by name)', () => {
      const products = [
         {
            id: 'p1',
            posId: '6b0d681e',
            posCode: '',
            name: 'Starý název',
            price: 70,
            inPos: true,
            posCategory: 'Chléb',
         },
      ];
      const plan = planPosSync(products, parseShoptetExport(EXPORT_XML).slice(0, 1));
      expect(plan.updates).toEqual([{ id: 'p1', changes: { name: 'Žitný chléb KVAS 600 g' } }]);
      expect(plan.created).toEqual([]);
   });
});

describe('applyPosPrices', () => {
   it('updates prices in the price list and on the board without mutating input', () => {
      const menu = [
         {
            nazev: 'Chléb',
            polozky: [
               { nazev: 'Žitný chléb', cena: 65 },
               { nazev: 'Jiný', cena: 10 },
            ],
         },
      ];
      const board = { poznamka: '', polozky: [{ nazev: 'Žitný chléb', cena: 65 }] };

      const result = applyPosPrices({ menu, board }, new Map([['Žitný chléb', 70]]));

      expect(result.changed).toBe(2);
      expect(result.menu[0].polozky[0].cena).toBe(70);
      expect(result.board?.polozky[0].cena).toBe(70);
      expect(menu[0].polozky[0].cena, 'input stays untouched').toBe(65);
   });
});

describe('looksLikeBrokenExport', () => {
   it('refuses an export that would take most products off the website', () => {
      expect(looksLikeBrokenExport(0, 0)).toBe(true);
      expect(looksLikeBrokenExport(9, 21)).toBe(true);
      expect(looksLikeBrokenExport(19, 21)).toBe(false); // two items really removed
   });
});

import { describe, expect, it } from 'vitest';

import {
   addItem,
   deriveBoardItems,
   moveItem,
   moveToCategory,
   toComparableMenu,
   toMenu,
   toStoredMenu,
   updateItem,
   withoutEmptyRows,
} from '@/features/offer/utils/menuState';
import { isDeepEqual } from '@/hooks/useIsDirty';

const RYE_BREAD = 'Žitný chléb';
const ROOT_BREAD = 'Kořenový chléb';
const ROLLS = 'Běžné pečivo';

const createMenu = () =>
   toMenu([
      {
         nazev: 'Chléb',
         polozky: [
            { nazev: RYE_BREAD, popis: '600 g', cena: 70, tabule: true },
            { nazev: ROOT_BREAD, cena: 45, skryto: true, tabule: true },
         ],
      },
      { nazev: ROLLS, polozky: [{ nazev: 'Rohlík', cena: 6 }] },
   ]);

describe('client ids', () => {
   it('gives every item its own id that moves with it and is left out when saving', () => {
      const menu = addItem(createMenu(), 1);
      const ids = menu.flatMap((category) => category.polozky.map((item) => item.clientId));
      expect(new Set(ids).size).toBe(4);

      const [rye, root] = menu[0].polozky;
      expect(moveItem(menu, 0, 0, 1)[0].polozky.map((item) => item.clientId)).toEqual([
         root.clientId,
         rye.clientId,
      ]);
      expect(moveToCategory(menu, 0, 0, ROLLS)[1].polozky.at(-1)?.clientId).toBe(rye.clientId);

      expect(toStoredMenu(menu)[0].polozky).toEqual([
         { nazev: RYE_BREAD, popis: '600 g', cena: 70, tabule: true },
         { nazev: ROOT_BREAD, cena: 45, skryto: true, tabule: true },
      ]);
   });
});

describe('moveToCategory', () => {
   it('moves the item to the end of the target category without touching the input', () => {
      const menu = createMenu();
      const next = moveToCategory(menu, 0, 0, ROLLS);

      expect(next.map((category) => category.polozky.map((item) => item.nazev))).toEqual([
         [ROOT_BREAD],
         ['Rohlík', RYE_BREAD],
      ]);
      expect(menu[0].polozky).toHaveLength(2);
   });

   it('ignores an unknown or the same category', () => {
      const menu = createMenu();
      expect(moveToCategory(menu, 0, 0, 'Neexistuje')).toBe(menu);
      expect(moveToCategory(menu, 0, 0, 'Chléb')).toBe(menu);
   });
});

describe('board', () => {
   it('derives board items from ticked items, also those hidden from the price list', () => {
      expect(deriveBoardItems(createMenu())).toEqual([
         { nazev: RYE_BREAD, popis: '600 g', cena: 70 },
         { nazev: ROOT_BREAD, cena: 45 },
      ]);
   });

   it('drops draft rows without a name before saving', () => {
      const menu = toMenu([
         {
            nazev: 'Koláče',
            polozky: [
               { nazev: '  ', cena: '' },
               { nazev: 'Koláček', cena: 30 },
            ],
         },
      ]);
      expect(withoutEmptyRows(menu)[0].polozky.map((item) => item.nazev)).toEqual(['Koláček']);
   });
});

describe('toComparableMenu', () => {
   const isChanged = (menu: ReturnType<typeof createMenu>) =>
      !isDeepEqual(toComparableMenu(menu), toComparableMenu(createMenu()));

   it('ignores client ids and empty draft rows', () => {
      expect(isChanged(createMenu())).toBe(false);
      expect(isChanged(addItem(createMenu(), 0))).toBe(false);
   });

   it('treats a flag or description set back to its original as unchanged', () => {
      const menu = createMenu();
      const toggled = updateItem(updateItem(menu, 1, 0, { skryto: true }), 1, 0, {
         skryto: false,
      });
      expect(isChanged(toggled)).toBe(false);
      expect(isChanged(updateItem(menu, 1, 0, { popis: '' }))).toBe(false);
   });

   it('detects an edited, moved or ticked item', () => {
      const menu = createMenu();
      expect(isChanged(updateItem(menu, 0, 0, { cena: 75 }))).toBe(true);
      expect(isChanged(moveItem(menu, 0, 0, 1))).toBe(true);
      expect(isChanged(updateItem(menu, 1, 0, { tabule: true }))).toBe(true);
   });
});

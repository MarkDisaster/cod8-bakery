// Every function returns a new menu and leaves its input untouched. Field names are Czech
// because the shape belongs to the bakery's existing website.

import type { Menu, MenuCategory, MenuItem } from '@/api/types';

/** An item while it is edited; `clientId` stays with it when it moves and is never saved. */
export type EditorItem = MenuItem & { clientId: string };

export type EditorCategory = Omit<MenuCategory, 'polozky'> & { polozky: EditorItem[] };

export type EditorMenu = EditorCategory[];

let lastClientId = 0;

const nextClientId = () => {
   lastClientId += 1;
   return `item-${lastClientId}`;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
   typeof value === 'object' && value !== null;

/**
 * Copies the stored price list; a category without items gets an empty list. The stored JSON
 * is trusted to have the site's shape otherwise, as the website itself reads it that way.
 */
export const toMenu = (raw: unknown): EditorMenu =>
   (Array.isArray(raw) ? raw : []).filter(isRecord).map(
      (category) =>
         ({
            ...category,
            polozky: Array.isArray(category.polozky)
               ? category.polozky
                    .filter(isRecord)
                    .map((item) => ({ ...item, clientId: nextClientId() }) as EditorItem)
               : [],
         }) as EditorCategory,
   );

export const toStoredMenu = (menu: EditorMenu): Menu =>
   menu.map((category) => ({
      ...category,
      polozky: category.polozky.map(({ clientId: _clientId, ...item }) => item),
   }));

/**
 * The price list as it would be saved, with optional fields filled in, to tell whether the
 * editor changed anything: an empty row, the editor's ids or a description typed and cleared
 * again (missing vs '') would otherwise look like a change.
 */
export const toComparableMenu = (menu: EditorMenu): Menu =>
   toStoredMenu(withoutEmptyRows(menu)).map((category) => ({
      ...category,
      polozky: category.polozky.map((item) => ({
         ...item,
         popis: item.popis ?? '',
         stitek: item.stitek ?? '',
         skryto: Boolean(item.skryto),
         tabule: Boolean(item.tabule),
      })),
   }));

/**
 * The "Dnes pečeme" board and the permanent price list are two separate places on the website,
 * so an item hidden from the price list (`skryto`) can still be on the board — e.g. a seasonal
 * item baked today that is not sold permanently.
 */
export const isOnBoard = (item: MenuItem) => Boolean(item.tabule);

const updateItems = (
   menu: EditorMenu,
   categoryIndex: number,
   change: (items: EditorItem[]) => EditorItem[],
) =>
   menu.map((category, index) =>
      index === categoryIndex ? { ...category, polozky: change(category.polozky) } : category,
   );

export const updateItem = (
   menu: EditorMenu,
   categoryIndex: number,
   itemIndex: number,
   patch: Partial<MenuItem>,
) =>
   updateItems(menu, categoryIndex, (items) =>
      items.map((item, index) => (index === itemIndex ? { ...item, ...patch } : item)),
   );

/** Swaps an item with its neighbour; moving past either end does nothing. */
export const moveItem = (menu: EditorMenu, categoryIndex: number, from: number, to: number) =>
   updateItems(menu, categoryIndex, (items) => {
      if (to < 0 || to >= items.length) {
         return items;
      }
      const next = [...items];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
   });

export const moveToCategory = (
   menu: EditorMenu,
   categoryIndex: number,
   itemIndex: number,
   targetName: string,
) => {
   const targetIndex = menu.findIndex((category) => category.nazev === targetName);
   if (targetIndex === -1 || targetIndex === categoryIndex) {
      return menu;
   }
   const item = menu[categoryIndex].polozky[itemIndex];
   return menu.map((category, index) => {
      if (index === categoryIndex) {
         return { ...category, polozky: category.polozky.filter((_, i) => i !== itemIndex) };
      }
      if (index === targetIndex) {
         return { ...category, polozky: [...category.polozky, item] };
      }
      return category;
   });
};

export const removeItem = (menu: EditorMenu, categoryIndex: number, itemIndex: number) =>
   updateItems(menu, categoryIndex, (items) => items.filter((_, index) => index !== itemIndex));

export const addItem = (menu: EditorMenu, categoryIndex: number) =>
   updateItems(menu, categoryIndex, (items) => [
      ...items,
      { nazev: '', popis: '', cena: '', skryto: false, tabule: false, clientId: nextClientId() },
   ]);

export const renameCategory = (menu: EditorMenu, categoryIndex: number, name: string) =>
   menu.map((category, index) =>
      index === categoryIndex ? { ...category, nazev: name } : category,
   );

/** Rows left without a name are drafts the staff never filled in. */
export const withoutEmptyRows = (menu: EditorMenu) =>
   menu.map((category) => ({
      ...category,
      polozky: category.polozky.filter((item) => item.nazev.trim()),
   }));

/** The board keeps its own copy of the ticked items, as the website reads it. */
export const deriveBoardItems = (menu: EditorMenu) =>
   menu.flatMap((category) =>
      category.polozky
         .filter(isOnBoard)
         .map((item) =>
            item.popis
               ? { nazev: item.nazev, popis: item.popis, cena: item.cena }
               : { nazev: item.nazev, cena: item.cena },
         ),
   );

/** Items shown in the permanent price list ("Stálá nabídka"). */
export const countOnMenu = (menu: EditorMenu) =>
   menu.reduce((sum, category) => sum + category.polozky.filter((item) => !item.skryto).length, 0);

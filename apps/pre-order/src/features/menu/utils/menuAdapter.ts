// The site renders its price list into #menu-grid as `.menu-item` rows; the item name is the
// text of `.menu-item-name` without its tag badge (e.g. "KVAS"). Rows are matched to orderable
// products by that name, which is the price list's own key. If the site's markup changes, this
// file and the `.menu-*` selectors in globals.css need to follow.

const MENU_GRID_ID = 'menu-grid';
const ROW_SELECTOR = '.menu-item';
const NAME_SELECTOR = '.menu-item-name';
const ORDERING_CLASS = 'po-ordering';

export type MenuRow = {
   row: HTMLElement;
   name: string;
};

export const findMenuGrid = () => document.getElementById(MENU_GRID_ID);

const readRowName = (row: Element) => {
   const nameElement = row.querySelector(NAME_SELECTOR);
   if (!nameElement) {
      return '';
   }
   return [...nameElement.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent ?? '')
      .join('')
      .trim();
};

export const listMenuRows = (grid: HTMLElement): MenuRow[] =>
   [...grid.querySelectorAll<HTMLElement>(ROW_SELECTOR)].map((row) => ({
      row,
      name: readRowName(row),
   }));

/** Marks the price list while the module offers ordering; its row styles apply only then. */
export const markOrdering = (grid: HTMLElement, isOrdering: boolean) => {
   grid.classList.toggle(ORDERING_CLASS, isOrdering);
};

/** The site re-renders the price list when fresh content arrives from its backend. */
export const observeMenuRerender = (grid: HTMLElement, onRerender: () => void) => {
   const observer = new MutationObserver(() => onRerender());
   observer.observe(grid, { childList: true });
   return () => observer.disconnect();
};

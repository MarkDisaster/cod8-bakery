// The choice is the tablet's, so it is kept in its browser.

export type PickupView = 'list' | 'cards';

const STORAGE_KEY = 'admin:pickup-view';

export const readPickupView = (): PickupView => {
   try {
      return localStorage.getItem(STORAGE_KEY) === 'cards' ? 'cards' : 'list';
   } catch {
      // Storage blocked: the default layout.
      return 'list';
   }
};

export const storePickupView = (view: PickupView) => {
   try {
      localStorage.setItem(STORAGE_KEY, view);
   } catch {
      // Storage blocked: the choice lasts until the page is reloaded.
   }
};

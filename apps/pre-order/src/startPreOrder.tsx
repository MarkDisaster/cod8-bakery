import type { Signal } from '@preact/signals';
import { effect, signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { createPortal, render } from 'preact';

import { createApi } from '@/api/apiClient';
import type { ShopInfo } from '@/config/config';
import { readConfig } from '@/config/config';
import { CartBar } from '@/features/cart/components/CartBar';
import { ItemControls } from '@/features/cart/components/ItemControls';
import { CheckoutDialog } from '@/features/checkout/components/CheckoutDialog';
import { DayPicker } from '@/features/day-picker/components/DayPicker';
import type { MenuRow } from '@/features/menu/utils/menuAdapter';
import {
   findMenuGrid,
   listMenuRows,
   markOrdering,
   observeMenuRerender,
} from '@/features/menu/utils/menuAdapter';
import type { AppState } from '@/store/appStore';
import { createAppState } from '@/store/appStore';
import type { OrderActions } from '@/store/orderActions';
import { createOrderActions } from '@/store/orderActions';
import { createOrderAttemptStore, findSessionStorage } from '@/store/orderAttemptStore';

const MOUNT_CLASS = 'po-mount';

const createRoot = () => {
   const element = document.createElement('div');
   element.className = MOUNT_CLASS;
   return element;
};

type RowMount = MenuRow & {
   key: number;
   container: HTMLElement;
};

type RowControlsProps = {
   container: HTMLElement;
   children: ComponentChildren;
};

const RowControls = ({ container, children }: RowControlsProps) =>
   createPortal(children, container);

type PreOrderProps = {
   state: AppState;
   actions: OrderActions;
   shop: ShopInfo;
   dayPickerRoot: HTMLElement;
   rowMounts: Signal<RowMount[]>;
};

const PreOrder = ({ state, actions, shop, dayPickerRoot, rowMounts }: PreOrderProps) => (
   <>
      {createPortal(<DayPicker state={state} actions={actions} />, dayPickerRoot)}
      {rowMounts.value.map(({ key, container, row, name }) => (
         <RowControls key={key} container={container}>
            <ItemControls state={state} actions={actions} row={row} name={name} />
         </RowControls>
      ))}
      <CartBar state={state} actions={actions} />
      <CheckoutDialog state={state} actions={actions} shop={shop} />
   </>
);

/**
 * One Preact root renders everything, the parts inside the site's markup through portals.
 * Without the config block or the price list the site simply stays a price list.
 */
export const startPreOrder = () => {
   const config = readConfig();
   const grid = findMenuGrid();
   if (!config || !grid) {
      return;
   }

   const state = createAppState();
   const actions = createOrderActions(
      createApi(config.apiUrl),
      state,
      createOrderAttemptStore(findSessionStorage()),
   );
   const shop = {
      pickupAddress: config.pickupAddress,
      phone: config.phone,
      privacyUrl: config.privacyUrl,
   };

   const dayPickerRoot = createRoot();
   grid.before(dayPickerRoot);

   // The site renders the rows itself and replaces them when fresh content arrives: rows still in
   // the price list keep their controls, new rows get a container, and the controls of removed
   // rows unmount with their portals.
   const rowMounts = signal<RowMount[]>([]);
   let nextKey = 0;
   const syncRowMounts = () => {
      const rows = listMenuRows(grid);
      const kept = rowMounts.value.filter((mount) => rows.some(({ row }) => row === mount.row));
      const added = rows
         .filter(({ row }) => !kept.some((mount) => mount.row === row))
         .map(({ row, name }) => {
            const container = createRoot();
            row.append(container);
            return { row, name, container, key: nextKey++ };
         });
      rowMounts.value = [...kept, ...added];
   };
   syncRowMounts();
   observeMenuRerender(grid, syncRowMounts);

   // The rows are laid out for the controls only while there are days to order for: with the
   // order server unreachable, or nothing on offer, the price list keeps the site's own layout.
   effect(() => {
      markOrdering(grid, state.status.value === 'ready' && state.days.value.length > 0);
   });

   const overlayRoot = createRoot();
   document.body.append(overlayRoot);
   render(
      <PreOrder
         state={state}
         actions={actions}
         shop={shop}
         dayPickerRoot={dayPickerRoot}
         rowMounts={rowMounts}
      />,
      overlayRoot,
   );

   void actions.start();
};

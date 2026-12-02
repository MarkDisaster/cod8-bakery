import { useRef } from 'preact/hooks';

import { MoreVerticalIcon } from '@/components/ui/icons/MoreVerticalIcon';
import { AppNav } from '@/features/layout/components/AppNav';

export type TopbarProps = {
   onLogout: () => void;
};

const OVERFLOW_MENU_ID = 'app-bar-overflow';

/**
 * Material top app bar, shown only on wide windows: the navigation and an overflow menu with
 * "Odhlásit" (a popover, which the browser closes on Escape and on a click outside it). Narrower
 * windows navigate with the bottom bar.
 */
export const Topbar = ({ onLogout }: TopbarProps) => {
   const menuRef = useRef<HTMLDivElement>(null);

   const handleLogout = () => {
      menuRef.current?.hidePopover();
      onLogout();
   };

   return (
      <header class="top-app-bar">
         <div class="top-app-bar__brand">
            Lembas<small class="top-app-bar__brand-sub">admin</small>
         </div>
         <AppNav placement="top" />
         <button
            type="button"
            class="top-app-bar__overflow"
            aria-label="Více"
            popovertarget={OVERFLOW_MENU_ID}
         >
            <MoreVerticalIcon />
         </button>
         <div ref={menuRef} id={OVERFLOW_MENU_ID} class="overflow-menu" popover="auto">
            <button type="button" class="overflow-menu__item" onClick={handleLogout}>
               Odhlásit
            </button>
         </div>
      </header>
   );
};

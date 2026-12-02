import { useRef } from 'preact/hooks';
import { useLocation } from 'preact-iso';

import { MoreVerticalIcon } from '@/components/ui/icons/MoreVerticalIcon';
import { screenUrl } from '@/constants/screens';
import { DESTINATIONS } from '@/features/layout/constants';
import { guardNavigation } from '@/features/layout/utils/guardNavigation';

export type TopbarProps = {
   onLogout: () => void;
};

const OVERFLOW_MENU_ID = 'app-bar-overflow';

/**
 * Material top app bar. Narrower windows show the current screen's title here and the
 * destinations in the bottom navigation bar, whose "Více" sheet also holds "Odhlásit"; wide
 * ones show the destinations here as tabs and "Odhlásit" in the overflow menu (a popover, which
 * the browser closes on Escape and on a click outside it).
 * The title is only visual: each screen has its own heading for assistive technology.
 */
export const Topbar = ({ onLogout }: TopbarProps) => {
   const { path } = useLocation();
   const current = DESTINATIONS.find(({ id }) => screenUrl(id) === path);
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
         {current && (
            <p class="top-app-bar__title" aria-hidden="true">
               {current.label}
            </p>
         )}
         <nav class="top-app-bar__tabs" aria-label="Obrazovky">
            {DESTINATIONS.map(({ id, label }) => (
               <a
                  key={id}
                  class="top-app-bar__tab"
                  href={screenUrl(id)}
                  aria-current={path === screenUrl(id) ? 'page' : undefined}
                  onClick={(event) => guardNavigation(event, screenUrl(id), path)}
               >
                  {label}
               </a>
            ))}
         </nav>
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

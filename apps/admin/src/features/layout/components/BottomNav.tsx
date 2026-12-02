import { useRef } from 'preact/hooks';
import { useLocation } from 'preact-iso';

import { LogoutIcon } from '@/components/ui/icons/LogoutIcon';
import { MoreIcon } from '@/components/ui/icons/MoreIcon';
import { screenUrl } from '@/constants/screens';
import { DESTINATIONS } from '@/features/layout/constants';
import { guardNavigation } from '@/features/layout/utils/guardNavigation';
import { cn } from '@/utils/cn';

const MORE_SHEET_ID = 'more-destinations';

const BAR_DESTINATIONS = DESTINATIONS.filter(({ isInBottomBar }) => isInBottomBar);
const MORE_DESTINATIONS = DESTINATIONS.filter(({ isInBottomBar }) => !isInBottomBar);

export type BottomNavProps = {
   onLogout: () => void;
};

/**
 * Material bottom navigation bar for tablet and phone widths. It holds at most five
 * destinations, so the two support screens and "Odhlásit" open from "Více" in a bottom sheet —
 * a popover, which the browser closes on Escape and on a tap outside it.
 */
export const BottomNav = ({ onLogout }: BottomNavProps) => {
   const { path } = useLocation();
   const sheetRef = useRef<HTMLDivElement>(null);
   const isMoreCurrent = MORE_DESTINATIONS.some(({ id }) => screenUrl(id) === path);

   const handleSheetNavigate = (event: MouseEvent, url: string) => {
      if (guardNavigation(event, url, path)) {
         sheetRef.current?.hidePopover();
      }
   };

   const handleLogout = () => {
      sheetRef.current?.hidePopover();
      onLogout();
   };

   return (
      <nav class="bottom-nav" aria-label="Obrazovky">
         <ul class="bottom-nav__list">
            {BAR_DESTINATIONS.map(({ id, short, Icon }) => (
               <li key={id} class="bottom-nav__entry">
                  <a
                     class="bottom-nav__item"
                     href={screenUrl(id)}
                     aria-current={path === screenUrl(id) ? 'page' : undefined}
                     onClick={(event) => guardNavigation(event, screenUrl(id), path)}
                  >
                     <Icon />
                     <span class="bottom-nav__label">{short}</span>
                  </a>
               </li>
            ))}
            <li class="bottom-nav__entry">
               <button
                  type="button"
                  class={cn('bottom-nav__item', isMoreCurrent && 'bottom-nav__item--current')}
                  popovertarget={MORE_SHEET_ID}
               >
                  <MoreIcon />
                  <span class="bottom-nav__label">Více</span>
               </button>
            </li>
         </ul>
         <div ref={sheetRef} id={MORE_SHEET_ID} class="sheet" popover="auto">
            <h2 class="sheet__title">Více</h2>
            <ul class="sheet__list">
               {MORE_DESTINATIONS.map(({ id, label, Icon }) => (
                  <li key={id}>
                     <a
                        class="sheet__item"
                        href={screenUrl(id)}
                        aria-current={path === screenUrl(id) ? 'page' : undefined}
                        onClick={(event) => handleSheetNavigate(event, screenUrl(id))}
                     >
                        <Icon />
                        {label}
                     </a>
                  </li>
               ))}
            </ul>
            <button type="button" class="sheet__item sheet__item--separated" onClick={handleLogout}>
               <LogoutIcon />
               Odhlásit
            </button>
         </div>
      </nav>
   );
};

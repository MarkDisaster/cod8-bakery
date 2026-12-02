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

/** Top: all destinations in the wide app bar. Bottom: at most five, the rest under "Více". */
export type AppNavProps = { placement: 'top' } | { placement: 'bottom'; onLogout: () => void };

/**
 * The screens' navigation, one style in both places. The bottom bar holds at most five
 * destinations, so the support screens and "Odhlásit" open from "Více" in a bottom sheet — a
 * popover, which the browser closes on Escape and on a tap outside it.
 */
export const AppNav = (props: AppNavProps) => {
   const { placement } = props;
   const { path } = useLocation();
   const sheetRef = useRef<HTMLDivElement>(null);
   const isBottom = placement === 'bottom';
   const destinations = isBottom ? BAR_DESTINATIONS : DESTINATIONS;
   const isMoreCurrent = MORE_DESTINATIONS.some(({ id }) => screenUrl(id) === path);

   const handleSheetNavigate = (event: MouseEvent, url: string) => {
      if (guardNavigation(event, url, path)) {
         sheetRef.current?.hidePopover();
      }
   };

   const handleLogout = (onLogout: () => void) => {
      sheetRef.current?.hidePopover();
      onLogout();
   };

   return (
      <nav class={cn('nav', `nav--${placement}`)} aria-label="Obrazovky">
         <ul class="nav__list">
            {destinations.map(({ id, label, short, Icon }) => (
               <li key={id} class="nav__entry">
                  <a
                     class="nav__item"
                     href={screenUrl(id)}
                     aria-current={path === screenUrl(id) ? 'page' : undefined}
                     onClick={(event) => guardNavigation(event, screenUrl(id), path)}
                  >
                     <Icon />
                     <span class="nav__label">{isBottom ? short : label}</span>
                  </a>
               </li>
            ))}
            {isBottom && (
               <li class="nav__entry">
                  <button
                     type="button"
                     class={cn('nav__item', isMoreCurrent && 'nav__item--current')}
                     popovertarget={MORE_SHEET_ID}
                  >
                     <MoreIcon />
                     <span class="nav__label">Více</span>
                  </button>
               </li>
            )}
         </ul>
         {props.placement === 'bottom' && (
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
               <button
                  type="button"
                  class="sheet__item sheet__item--separated"
                  onClick={() => handleLogout(props.onLogout)}
               >
                  <LogoutIcon />
                  Odhlásit
               </button>
            </div>
         )}
      </nav>
   );
};

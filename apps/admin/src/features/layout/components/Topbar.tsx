import { useEffect, useRef } from 'preact/hooks';
import { useLocation } from 'preact-iso';

import type { ScreenId } from '@/constants/screens';
import { screenUrl } from '@/constants/screens';
import { confirmDiscard } from '@/hooks/useUnsavedChanges';

/**
 * Only one of the two labels is displayed; `display: none` also leaves the other out of the
 * accessible name.
 */
const NAVIGATION: ReadonlyArray<{ id: ScreenId; label: string; short: string }> = [
   { id: 'pickup', label: 'K výdeji', short: 'Výdej' },
   { id: 'new-order', label: 'Nová objednávka', short: 'Objednávka' },
   { id: 'quotas', label: 'Plán pečení', short: 'Plán' },
   { id: 'production', label: 'Výrobní list', short: 'Výroba' },
   { id: 'opening-hours', label: 'Otevírací doba', short: 'Hodiny' },
   { id: 'offer', label: 'Nabídka na webu', short: 'Nabídka' },
];

export type TopbarProps = {
   onLogout: () => void;
};

/**
 * The screens are always one tap away, also in a third of a split tablet: moving between the
 * pickup list and a new order is what staff do most.
 */
export const Topbar = ({ onLogout }: TopbarProps) => {
   const { path } = useLocation();
   const currentRef = useRef<HTMLAnchorElement>(null);

   // In a narrow window the bar scrolls sideways: the current screen is brought into view.
   useEffect(() => {
      currentRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
   }, [path]);

   // The router navigates from a click listener on `window` that cannot be cancelled with
   // `preventDefault`, so a declined navigation must not reach it at all.
   const handleNavigate = (event: MouseEvent, url: string) => {
      if (url !== path && !confirmDiscard()) {
         event.preventDefault();
         event.stopPropagation();
      }
   };

   return (
      <header class="topbar">
         <div class="brand">
            Lembas<small class="brand__sub">admin</small>
         </div>
         <nav class="tabs">
            {NAVIGATION.map(({ id, label, short }) => (
               <a
                  key={id}
                  ref={path === screenUrl(id) ? currentRef : undefined}
                  class="tab"
                  href={screenUrl(id)}
                  aria-current={path === screenUrl(id) ? 'page' : undefined}
                  onClick={(event) => handleNavigate(event, screenUrl(id))}
               >
                  <span class="tab__label">{label}</span>
                  <span class="tab__label-short">{short}</span>
               </a>
            ))}
         </nav>
         <button type="button" class="logout" onClick={onLogout}>
            Odhlásit
         </button>
      </header>
   );
};

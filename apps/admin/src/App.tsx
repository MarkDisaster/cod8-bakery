import { pragueIsoDate } from '@lembas/shared/utils/format';
import { useEffect, useState } from 'preact/hooks';
import { Route, Router, useLocation } from 'preact-iso';

import { pb } from '@/api/pocketbase';
import { StatusRegion } from '@/components/ui/StatusRegion';
import type { ScreenId, ScreenProps } from '@/constants/screens';
import { screenUrl } from '@/constants/screens';
import { Login } from '@/features/auth/components/Login';
import { useSession } from '@/features/auth/hooks/useSession';
import { AppNav } from '@/features/layout/components/AppNav';
import { Topbar } from '@/features/layout/components/Topbar';
import { confirmDiscard, hasUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { NewOrder } from '@/routes/NewOrder';
import { OfferPage } from '@/routes/OfferPage';
import { OpeningHours } from '@/routes/OpeningHours';
import { Pickup } from '@/routes/Pickup';
import { Production } from '@/routes/Production';
import { Quotas } from '@/routes/Quotas';
import type { DayChoice } from '@/utils/dayChoice';
import { resolveDay, toDayChoice } from '@/utils/dayChoice';

/** The counter works with today; planning and baking look one day ahead. */
const DEFAULT_DAY_OFFSET: Record<ScreenId, 0 | 1> = {
   offer: 0,
   pickup: 0,
   'new-order': 1,
   quotas: 1,
   production: 1,
   'opening-hours': 0,
};

const DEFAULT_SCREEN: ScreenId = 'pickup';

/** How often the app checks whether the Prague day has changed (the tablet runs overnight). */
const DAY_CHECK_INTERVAL_MS = 60_000;

const ToDefaultScreen = () => {
   const { route } = useLocation();

   useEffect(() => {
      route(screenUrl(DEFAULT_SCREEN), true);
   }, [route]);

   return null;
};

const signOut = () => {
   if (confirmDiscard()) {
      pb.authStore.clear();
   }
};

export const App = () => {
   const isSignedIn = useSession();
   const [today, setToday] = useState(() => pragueIsoDate());
   const [dayByScreen, setDayByScreen] = useState<Partial<Record<ScreenId, DayChoice>>>({});
   // A confirmation belongs to the screen and day it was saved on; navigating hides it.
   const [flash, setFlash] = useState<string | null>(null);

   // A new day moves the screens that show today or tomorrow, which reloads them — so it waits
   // until no form has unsaved changes.
   useEffect(() => {
      const followCalendar = () => {
         if (!hasUnsavedChanges()) {
            setToday(pragueIsoDate());
         }
      };
      const timer = setInterval(followCalendar, DAY_CHECK_INTERVAL_MS);
      document.addEventListener('visibilitychange', followCalendar);
      return () => {
         clearInterval(timer);
         document.removeEventListener('visibilitychange', followCalendar);
      };
   }, []);

   if (!isSignedIn) {
      return <Login />;
   }

   const hideFlash = () => setFlash(null);

   const screenProps = (screen: ScreenId): ScreenProps => {
      const date = resolveDay(
         dayByScreen[screen] ?? { offsetDays: DEFAULT_DAY_OFFSET[screen] },
         today,
      );
      return {
         date,
         onDateChange: (next) => {
            if (next !== date && !confirmDiscard()) {
               return;
            }
            // The day picker compares with the current day, which `today` may not have caught up to.
            const currentDay = pragueIsoDate();
            hideFlash();
            setToday(currentDay);
            setDayByScreen((current) => ({
               ...current,
               [screen]: toDayChoice(next, currentDay),
            }));
         },
         onSaved: setFlash,
      };
   };

   return (
      <div class="app">
         <Topbar onLogout={signOut} />
         <div class="app__content">
            <main class="app__main">
               <StatusRegion message={flash ? { variant: 'ok', text: flash } : null} />
               <Router onRouteChange={hideFlash}>
                  <Route
                     path={screenUrl('offer')}
                     component={OfferPage}
                     {...screenProps('offer')}
                  />
                  <Route path={screenUrl('pickup')} component={Pickup} {...screenProps('pickup')} />
                  <Route
                     path={screenUrl('new-order')}
                     component={NewOrder}
                     {...screenProps('new-order')}
                  />
                  <Route path={screenUrl('quotas')} component={Quotas} {...screenProps('quotas')} />
                  <Route
                     path={screenUrl('production')}
                     component={Production}
                     {...screenProps('production')}
                  />
                  <Route
                     path={screenUrl('opening-hours')}
                     component={OpeningHours}
                     {...screenProps('opening-hours')}
                  />
                  <Route default component={ToDefaultScreen} />
               </Router>
            </main>
         </div>
         <AppNav placement="bottom" onLogout={signOut} />
      </div>
   );
};

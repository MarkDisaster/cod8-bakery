import { pragueIsoDate } from '@lembas/shared/utils/format';
import { useCallback } from 'preact/hooks';

import { pickupApi } from '@/api/endpoints/pickup';
import { DateToolbar } from '@/components/common/DateToolbar';
import { WhenReady } from '@/components/common/WhenReady';
import type { ScreenProps } from '@/constants/screens';
import { PickupBoard } from '@/features/pickup/components/PickupBoard';
import { PICKUP_TITLE } from '@/features/pickup/constants';
import { countPending } from '@/features/pickup/utils/pickupOrders';
import { useAsync } from '@/hooks/useAsync';

export const Pickup = ({ date, onDateChange }: ScreenProps) => {
   const tomorrow = pragueIsoDate(new Date(), 1);

   // Nothing waiting today? Count tomorrow's orders so they don't look "lost".
   const load = useCallback(async () => {
      const pickup = await pickupApi.getPickup(date);
      const needsHint = date === pragueIsoDate() && countPending(pickup.orders) === 0;
      const waitingTomorrow = needsHint
         ? countPending((await pickupApi.getPickup(pragueIsoDate(new Date(), 1))).orders)
         : 0;
      return { ...pickup, waitingTomorrow };
   }, [date]);
   const state = useAsync(load);

   if (state.status !== 'ready') {
      return (
         <>
            <DateToolbar title={PICKUP_TITLE} date={date} onChange={onDateChange} />
            <WhenReady state={state} />
         </>
      );
   }
   return (
      <PickupBoard
         date={date}
         onDateChange={onDateChange}
         initialOrders={state.data.orders}
         pickupWindows={state.data.pickupWindows}
         waitingTomorrow={state.data.waitingTomorrow}
         onShowTomorrow={() => onDateChange(tomorrow)}
      />
   );
};

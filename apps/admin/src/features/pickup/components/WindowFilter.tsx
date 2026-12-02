import type { PickupWindow } from '@lembas/shared/api/types';

import type { PickupOrder } from '@/api/types';
import { chipClass } from '@/components/ui/Chip';
import { ClockIcon } from '@/components/ui/icons/ClockIcon';
import { countPending, pickupTime } from '@/features/pickup/utils/pickupOrders';
import { cn } from '@/utils/cn';

const ALL_WINDOWS = '';

export type WindowFilterProps = {
   pickupWindows: PickupWindow[];
   orders: PickupOrder[];
   /** The pickup window whose orders are shown; null shows the whole day. */
   value: string | null;
   onChange: (windowId: string | null) => void;
   class?: string;
};

/** A native <select> laid over the chip, so a tablet opens its own list. */
export const WindowFilter = ({
   pickupWindows,
   orders,
   value,
   onChange,
   class: className,
}: WindowFilterProps) => {
   const selected = pickupWindows.find((window) => window.id === value);

   return (
      <span
         class={chipClass(
            { isActive: Boolean(selected), hasIcon: true },
            cn('select-chip', className),
         )}
      >
         <ClockIcon />
         {selected && pickupTime(selected.label)}
         <select
            class="select-chip__select"
            aria-label="Čas vyzvednutí"
            value={value ?? ALL_WINDOWS}
            onChange={(event) => onChange(event.currentTarget.value || null)}
         >
            <option value={ALL_WINDOWS}>Všechny časy · čeká {countPending(orders)}</option>
            {pickupWindows.map((window) => (
               <option key={window.id} value={window.id}>
                  {pickupTime(window.label)} · čeká{' '}
                  {countPending(orders.filter((order) => order.pickupWindow === window.id))}
               </option>
            ))}
         </select>
      </span>
   );
};

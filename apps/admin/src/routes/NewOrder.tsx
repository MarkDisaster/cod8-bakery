// Same capacity rules as the website, except that staff may still record an order after the
// deadline.

import { useCallback } from 'preact/hooks';

import { dayApi } from '@/api/endpoints/day';
import { newOrderApi } from '@/api/endpoints/newOrder';
import { DateToolbar } from '@/components/common/DateToolbar';
import { WhenReady } from '@/components/common/WhenReady';
import { Notice } from '@/components/ui/Notice';
import type { ScreenProps } from '@/constants/screens';
import { OrderForm } from '@/features/new-order/components/OrderForm';
import { NEW_ORDER_TITLE } from '@/features/new-order/constants';
import { withCategories } from '@/features/new-order/utils/orderState';
import { useAsync } from '@/hooks/useAsync';

/**
 * The availability (what is left, prices, pickup windows, whether the day is open) is what the
 * website orders against; it has no category, so the staff day supplies it for the grouping.
 */
const loadOrderData = async (date: string) => {
   const [availability, day] = await Promise.all([
      newOrderApi.getAvailability(date),
      dayApi.getDay(date),
   ]);
   return {
      availability,
      products: withCategories(availability.products, day.products),
      isClosed: day.closed,
   };
};

export const NewOrder = ({ date, onDateChange, onSaved }: ScreenProps) => {
   const load = useCallback(() => loadOrderData(date), [date]);
   const state = useAsync(load);

   const handleSaved = (message: string) => {
      onSaved(message);
      state.reload();
   };

   if (state.status === 'ready' && !state.data.isClosed && state.data.products.length > 0) {
      return (
         <OrderForm
            availability={state.data.availability}
            products={state.data.products}
            onRefresh={async () => (await loadOrderData(date)).products}
            date={date}
            onDateChange={onDateChange}
            onSaved={handleSaved}
         />
      );
   }
   return (
      <>
         <DateToolbar title={NEW_ORDER_TITLE} date={date} onChange={onDateChange} />
         <WhenReady state={state}>
            {({ isClosed }) => (
               <Notice variant="warn">
                  {isClosed
                     ? 'Tento den je v Plánu pečení zavřený, objednávky na něj zapsat nejde.'
                     : 'Na tento den není nic naplánováno. Nejdřív ho nastavte v Plánu pečení.'}
               </Notice>
            )}
         </WhenReady>
      </>
   );
};

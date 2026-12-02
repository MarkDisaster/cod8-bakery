import { useCallback } from 'preact/hooks';

import { productionApi } from '@/api/endpoints/production';
import { DateToolbar } from '@/components/common/DateToolbar';
import { WhenReady } from '@/components/common/WhenReady';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import type { ScreenProps } from '@/constants/screens';
import { ProductionSheet } from '@/features/production/components/ProductionSheet';
import { useAsync } from '@/hooks/useAsync';

export const Production = ({ date, onDateChange }: ScreenProps) => {
   const load = useCallback(() => productionApi.getProduction(date), [date]);
   const state = useAsync(load);

   return (
      <>
         <DateToolbar
            title="Výrobní list"
            date={date}
            onChange={onDateChange}
            action={
               <Button
                  class="toolbar__btn no-print"
                  disabled={state.status !== 'ready' || state.data.rows.length === 0}
                  onClick={() => window.print()}
               >
                  Vytisknout
               </Button>
            }
         />
         <WhenReady state={state}>
            {({ rows, pickupWindows }) =>
               rows.length === 0 ? (
                  <Notice variant="warn">
                     Na tento den není nic naplánováno. Nastavte ho v Plánu pečení.
                  </Notice>
               ) : (
                  <ProductionSheet date={date} rows={rows} pickupWindows={pickupWindows} />
               )
            }
         </WhenReady>
      </>
   );
};

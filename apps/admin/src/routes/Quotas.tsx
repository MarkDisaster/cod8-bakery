import { useCallback, useState } from 'preact/hooks';

import { dayApi } from '@/api/endpoints/day';
import { DateToolbar } from '@/components/common/DateToolbar';
import { WhenReady } from '@/components/common/WhenReady';
import type { ScreenProps } from '@/constants/screens';
import { DefaultDayForm } from '@/features/quotas/components/DefaultDayForm';
import { QuotasForm } from '@/features/quotas/components/QuotasForm';
import { DEFAULT_DAY_TITLE, QUOTAS_TITLE } from '@/features/quotas/constants';
import { useAsync } from '@/hooks/useAsync';
import { confirmDiscard } from '@/hooks/useUnsavedChanges';

type DayQuotasProps = ScreenProps & {
   onEditDefaultDay: () => void;
};

const DayQuotas = ({ date, onDateChange, onSaved, onEditDefaultDay }: DayQuotasProps) => {
   const load = useCallback(() => dayApi.getDay(date), [date]);
   const state = useAsync(load);

   const handleSaved = (message: string) => {
      onSaved(message);
      state.reload();
   };

   if (state.status !== 'ready') {
      return (
         <>
            <DateToolbar
               title={QUOTAS_TITLE}
               date={date}
               onChange={onDateChange}
               otherChoice={{
                  label: DEFAULT_DAY_TITLE,
                  isActive: false,
                  onSelect: onEditDefaultDay,
               }}
            />
            <WhenReady state={state} />
         </>
      );
   }
   return (
      <QuotasForm
         day={state.data}
         date={date}
         onDateChange={onDateChange}
         onSaved={handleSaved}
         onEditDefaultDay={onEditDefaultDay}
      />
   );
};

const DefaultDayQuotas = ({ date, onDateChange, onSaved }: ScreenProps) => {
   const state = useAsync(dayApi.getDefaultDay);

   const handleSaved = (message: string) => {
      onSaved(message);
      state.reload();
   };

   if (state.status !== 'ready') {
      return (
         <>
            <DateToolbar
               title={QUOTAS_TITLE}
               date={date}
               onChange={onDateChange}
               otherChoice={{
                  label: DEFAULT_DAY_TITLE,
                  isActive: true,
                  onSelect: () => undefined,
               }}
            />
            <WhenReady state={state} />
         </>
      );
   }
   return (
      <DefaultDayForm
         defaultDay={state.data}
         date={date}
         onDateChange={onDateChange}
         onSaved={handleSaved}
      />
   );
};

export const Quotas = (props: ScreenProps) => {
   const { date, onDateChange } = props;
   // The default day is shown in place of the day the screen was on; picking a day leaves it.
   const [defaultDayOver, setDefaultDayOver] = useState<string | null>(null);

   // The app shell moved to another day (it asks before discarding the form): state adjusted
   // during render, so returning to the earlier day later does not bring the default day back.
   if (defaultDayOver !== null && defaultDayOver !== date) {
      setDefaultDayOver(null);
   }

   const showDefaultDay = () => {
      if (confirmDiscard()) {
         setDefaultDayOver(date);
      }
   };
   const leaveDefaultDay = (next: string) => {
      if (next !== date) {
         onDateChange(next);
      } else if (confirmDiscard()) {
         setDefaultDayOver(null);
      }
   };

   return defaultDayOver === date ? (
      <DefaultDayQuotas {...props} onDateChange={leaveDefaultDay} />
   ) : (
      <DayQuotas {...props} onEditDefaultDay={showDefaultDay} />
   );
};

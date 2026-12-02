import { openingHoursApi } from '@/api/endpoints/openingHours';
import { ScreenToolbar } from '@/components/common/ScreenToolbar';
import { WhenReady } from '@/components/common/WhenReady';
import type { ScreenProps } from '@/constants/screens';
import { OpeningHoursForm } from '@/features/opening-hours/components/OpeningHoursForm';
import { OPENING_HOURS_TITLE } from '@/features/opening-hours/constants';
import { useAsync } from '@/hooks/useAsync';

export const OpeningHours = ({ onSaved }: ScreenProps) => {
   const state = useAsync(openingHoursApi.getOpeningHours);

   const handleSaved = (message: string) => {
      onSaved(message);
      state.reload();
   };

   if (state.status !== 'ready') {
      return (
         <>
            <ScreenToolbar title={OPENING_HOURS_TITLE} />
            <WhenReady state={state} />
         </>
      );
   }
   return <OpeningHoursForm openingHours={state.data} onSaved={handleSaved} />;
};

// The website takes no orders on a closed day, and on an open one only until it closes; no order
// deadline may be later than that.

import { ApiError } from '@lembas/shared/api/apiError';
import type { DayGroup, DayHours, OpeningHours } from '@lembas/shared/api/types';
import { useFieldErrors } from '@lembas/shared/hooks/useFieldErrors';
import type { TargetedSubmitEvent } from 'preact';
import { useState } from 'preact/hooks';

import { openingHoursApi } from '@/api/endpoints/openingHours';
import { ScreenToolbar } from '@/components/common/ScreenToolbar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Notice } from '@/components/ui/Notice';
import { DayHoursRow } from '@/features/opening-hours/components/DayHoursRow';
import { OPENING_HOURS_TITLE } from '@/features/opening-hours/constants';
import { useIsDirty } from '@/hooks/useIsDirty';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { errorMessage } from '@/utils/errors';

const COLUMNS = ['Dny', 'Zavřeno', 'Od', 'Do'] as const;

const DAY_GROUPS: ReadonlyArray<{ id: DayGroup; label: string }> = [
   { id: 'weekdays', label: 'Pondělí – pátek' },
   { id: 'weekendsAndHolidays', label: 'Víkendy a státní svátky' },
];

export type OpeningHoursFormProps = {
   openingHours: OpeningHours;
   onSaved: (message: string) => void;
};

export const OpeningHoursForm = ({ openingHours, onSaved }: OpeningHoursFormProps) => {
   const [hours, setHours] = useState(openingHours);
   const [error, setError] = useState<string | null>(null);
   const [isSaving, setIsSaving] = useState(false);
   const fields = useFieldErrors();
   const isDirty = useIsDirty(hours);
   useUnsavedChanges(isDirty);

   const handleGroupChange = (group: DayGroup, patch: Partial<DayHours>) =>
      setHours((current) => ({ ...current, [group]: { ...current[group], ...patch } }));

   const handleSubmit = async (event: TargetedSubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!fields.validate(form)) {
         return;
      }
      setIsSaving(true);
      setError(null);
      try {
         await openingHoursApi.saveOpeningHours(hours);
         setIsSaving(false);
         onSaved('Uloženo. Web přijímá objednávky podle nové otevírací doby.');
      } catch (saveError) {
         const fieldErrors = saveError instanceof ApiError ? saveError.fieldErrors : {};
         if (Object.keys(fieldErrors).length > 0) {
            fields.show(form, fieldErrors);
         } else {
            setError(errorMessage(saveError));
         }
         setIsSaving(false);
      }
   };

   return (
      <>
         <ScreenToolbar
            title={OPENING_HOURS_TITLE}
            action={
               <Button
                  class="toolbar__btn"
                  type="submit"
                  form="opening-hours-form"
                  disabled={isSaving || !isDirty}
               >
                  Uložit
               </Button>
            }
         />
         <form id="opening-hours-form" noValidate onSubmit={handleSubmit} onInput={fields.clear}>
            {error && <Notice variant="error">{error}</Notice>}
            <Card>
               <p class="muted">Web přijímá objednávky jen v otevřené dny a do času zavření.</p>
               <table class="table table--stack table--opening-hours">
                  <thead class="table__head">
                     <tr>
                        {COLUMNS.map((label) => (
                           <th key={label} scope="col" class="table__header">
                              {label}
                           </th>
                        ))}
                     </tr>
                  </thead>
                  <tbody>
                     {DAY_GROUPS.map(({ id, label }, index) => (
                        <DayHoursRow
                           key={id}
                           group={id}
                           label={label}
                           hours={hours[id]}
                           onChange={(patch) => handleGroupChange(id, patch)}
                           fields={fields}
                           isLast={index === DAY_GROUPS.length - 1}
                        />
                     ))}
                  </tbody>
               </table>
            </Card>
         </form>
      </>
   );
};

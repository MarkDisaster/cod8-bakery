// The default day: the quotas of every open day that has none of its own, so staff set up
// only the days that differ.

import { useFieldErrors } from '@lembas/shared/hooks/useFieldErrors';
import type { TargetedSubmitEvent } from 'preact';
import { useState } from 'preact/hooks';

import { dayApi } from '@/api/endpoints/day';
import type { DefaultDay } from '@/api/types';
import { DateToolbar } from '@/components/common/DateToolbar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Notice } from '@/components/ui/Notice';
import { QuotaTable } from '@/features/quotas/components/QuotaTable';
import { DEFAULT_DAY_TITLE, QUOTAS_TITLE } from '@/features/quotas/constants';
import type { QuotaInput } from '@/features/quotas/utils/quotaInputs';
import { toQuotaInputs, toQuotaValues } from '@/features/quotas/utils/quotaInputs';
import { useIsDirty } from '@/hooks/useIsDirty';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { errorMessage } from '@/utils/errors';

export type DefaultDayFormProps = {
   defaultDay: DefaultDay;
   /** The day the screen returns to; picking any day leaves the default day. */
   date: string;
   onDateChange: (date: string) => void;
   onSaved: (message: string) => void;
};

export const DefaultDayForm = ({
   defaultDay,
   date,
   onDateChange,
   onSaved,
}: DefaultDayFormProps) => {
   const [inputs, setInputs] = useState(() => toQuotaInputs(defaultDay.products));
   const [error, setError] = useState<string | null>(null);
   const [isSaving, setIsSaving] = useState(false);
   const fields = useFieldErrors();
   const quotas = toQuotaValues(defaultDay.products, inputs);
   const isDirty = useIsDirty(quotas);
   useUnsavedChanges(isDirty);

   const handleQuotaChange = (productId: string, patch: Partial<QuotaInput>) =>
      setInputs((current) => ({ ...current, [productId]: { ...current[productId], ...patch } }));

   const handleSubmit = async (event: TargetedSubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!fields.validate(event.currentTarget)) {
         return;
      }
      setIsSaving(true);
      setError(null);
      try {
         await dayApi.saveDefaultDay(quotas);
         onSaved('Uloženo. Dny bez vlastního plánu se řídí výchozím plánem.');
      } catch (saveError) {
         setError(errorMessage(saveError));
         setIsSaving(false);
      }
   };

   return (
      <>
         <DateToolbar
            title={QUOTAS_TITLE}
            date={date}
            onChange={onDateChange}
            otherChoice={{ label: DEFAULT_DAY_TITLE, isActive: true, onSelect: () => undefined }}
            action={
               <Button
                  class="toolbar__btn"
                  type="submit"
                  form="default-day-form"
                  disabled={isSaving || !isDirty}
               >
                  Uložit výchozí plán
               </Button>
            }
         />
         <form id="default-day-form" noValidate onSubmit={handleSubmit} onInput={fields.clear}>
            {error && <Notice variant="error">{error}</Notice>}
            <Card>
               <p class="muted">
                  Platí pro každý den, kdy je otevřeno a který nemá vlastní plán. Den, který se má
                  lišit, vyberte nahoře a upravte zvlášť. Den, na který už někdo objednal, si své
                  kusy drží — změna se ho netýká.
               </p>
               <QuotaTable
                  products={defaultDay.products}
                  inputs={inputs}
                  onChange={handleQuotaChange}
                  fields={fields}
                  hasOrders={false}
               />
            </Card>
         </form>
      </>
   );
};

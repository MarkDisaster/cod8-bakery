// A day follows the default day until it is saved here with its own numbers.

import { ApiError } from '@lembas/shared/api/apiError';
import { useFieldErrors } from '@lembas/shared/hooks/useFieldErrors';
import { PRAGUE_TIME_ZONE } from '@lembas/shared/utils/format';
import type { TargetedSubmitEvent } from 'preact';
import { useState } from 'preact/hooks';

import { dayApi } from '@/api/endpoints/day';
import type { DayInput, StaffDay } from '@/api/types';
import { DateToolbar } from '@/components/common/DateToolbar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Notice';
import { QuotaTable } from '@/features/quotas/components/QuotaTable';
import { DEFAULT_DAY_TITLE, QUOTAS_TITLE } from '@/features/quotas/constants';
import type { QuotaInput } from '@/features/quotas/utils/quotaInputs';
import { toQuotaInputs, toQuotaValues } from '@/features/quotas/utils/quotaInputs';
import { useIsDirty } from '@/hooks/useIsDirty';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { errorMessage } from '@/utils/errors';
import { defaultDeadline, fromDateTimeLocal, toDateTimeLocal } from '@/utils/format';

/** `latest` is an ISO instant. */
const deadlineError = (latest: string) =>
   `Vyplňte uzávěrku, nejpozději ${new Date(latest).toLocaleString('cs', { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: PRAGUE_TIME_ZONE })}.`;

export type QuotasFormProps = {
   day: StaffDay;
   date: string;
   onDateChange: (date: string) => void;
   onSaved: (message: string) => void;
   onEditDefaultDay: () => void;
};

export const QuotasForm = ({
   day,
   date,
   onDateChange,
   onSaved,
   onEditDefaultDay,
}: QuotasFormProps) => {
   const [isClosed, setIsClosed] = useState(day.closed);
   const [deadline, setDeadline] = useState(
      toDateTimeLocal(day.orderDeadline || defaultDeadline(date)),
   );
   const [note, setNote] = useState(day.note);
   const [inputs, setInputs] = useState(() => toQuotaInputs(day.products));
   const [error, setError] = useState<string | null>(null);
   const [isSaving, setIsSaving] = useState(false);
   const fields = useFieldErrors();
   const dayInput: DayInput = {
      date,
      closed: isClosed,
      orderDeadline: fromDateTimeLocal(deadline),
      note,
      quotas: toQuotaValues(day.products, inputs),
   };
   const hasChanges = useIsDirty(dayInput);
   useUnsavedChanges(hasChanges);
   // A day nothing plans yet is opened by saving it, even as it is. A day planned by the default
   // day is already open; saving it unchanged would only stop it following the default.
   const isUnplanned = !day.exists && !day.usesDefaults;
   const isDirty = isUnplanned || hasChanges;

   const handleQuotaChange = (productId: string, patch: Partial<QuotaInput>) =>
      setInputs((current) => ({ ...current, [productId]: { ...current[productId], ...patch } }));

   const handleSubmit = async (event: TargetedSubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!fields.validate(form)) {
         return;
      }
      setIsSaving(true);
      setError(null);
      try {
         await dayApi.saveDay(dayInput);
         setIsSaving(false);
         onSaved('Uloženo. Formulář na webu teď nabízí nastavené kusy.');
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
         <DateToolbar
            title={QUOTAS_TITLE}
            date={date}
            onChange={onDateChange}
            otherChoice={{ label: DEFAULT_DAY_TITLE, isActive: false, onSelect: onEditDefaultDay }}
            action={
               <Button
                  class="toolbar__btn"
                  type="submit"
                  form="quotas-form"
                  disabled={isSaving || !isDirty}
               >
                  Uložit den
               </Button>
            }
         />
         <form id="quotas-form" noValidate onSubmit={handleSubmit} onInput={fields.clear}>
            {error && <Notice variant="error">{error}</Notice>}
            {day.hours.closed && (
               <Notice variant="warn">
                  Podle otevírací doby je v tento den zavřeno
                  {day.holiday && ` (svátek: ${day.holiday})`} — web na něj objednávky nepřijme.
               </Notice>
            )}
            {day.usesDefaults && (
               <Notice variant="ok">
                  Tento den nemá vlastní plán, platí pro něj {DEFAULT_DAY_TITLE}. Když tu něco
                  změníte a uložíte, bude se lišit jen tento den.
               </Notice>
            )}
            {isUnplanned && (
               <Notice variant="warn">
                  Tento den zatím není otevřený. Vyplňte kusy a uložte — tím se otevře pro
                  objednávky. Aby se dny otevíraly samy, nastavte {DEFAULT_DAY_TITLE}.
               </Notice>
            )}
            <Card>
               <div class="day-options">
                  <Field
                     label="Uzávěrka objednávek"
                     htmlFor="day-deadline"
                     errorKey="orderDeadline"
                     error={fields.errors.orderDeadline}
                  >
                     <Input
                        id="day-deadline"
                        name="orderDeadline"
                        type="datetime-local"
                        required
                        max={toDateTimeLocal(day.latestOrderDeadline)}
                        data-error={deadlineError(day.latestOrderDeadline)}
                        {...fields.describe('orderDeadline')}
                        value={deadline}
                        onInput={(event) => setDeadline(event.currentTarget.value)}
                     />
                  </Field>
                  <Field label="Poznámka ke dni" htmlFor="day-note" class="field--grow">
                     <Input
                        id="day-note"
                        maxLength={300}
                        placeholder="např. Rohlíky pečeme 3× denně"
                        value={note}
                        onInput={(event) => setNote(event.currentTarget.value)}
                     />
                  </Field>
                  <Checkbox
                     id="day-closed"
                     label="Zavřeno (nepéct, neobjednávat)"
                     checked={isClosed}
                     onChange={(event) => setIsClosed(event.currentTarget.checked)}
                  />
               </div>
               <p class="muted">
                  Na objednávky: kolik kusů si lidé mohou zamluvit. Na pult: kolik upéct navíc.
                  Prázdné pole = nepeče se.
               </p>
               <QuotaTable
                  products={day.products}
                  inputs={inputs}
                  onChange={handleQuotaChange}
                  fields={fields}
                  hasOrders
               />
            </Card>
         </form>
      </>
   );
};

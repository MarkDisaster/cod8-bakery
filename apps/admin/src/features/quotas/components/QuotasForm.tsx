// A day follows the default day until it is saved here with its own numbers.

import { ApiError } from '@lembas/shared/api/apiError';
import { useFieldErrors } from '@lembas/shared/hooks/useFieldErrors';
import { PRAGUE_TIME_ZONE } from '@lembas/shared/utils/format';
import type { TargetedSubmitEvent } from 'preact';
import { useState } from 'preact/hooks';

import { dayApi } from '@/api/endpoints/day';
import type { DayInput, StaffDay } from '@/api/types';
import { DateToolbar } from '@/components/common/DateToolbar';
import { FieldError } from '@/components/ui/FieldError';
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
               <button
                  class="btn toolbar__btn"
                  type="submit"
                  form="quotas-form"
                  disabled={isSaving || !isDirty}
               >
                  Uložit den
               </button>
            }
         />
         <form id="quotas-form" noValidate onSubmit={handleSubmit} onInput={fields.clear}>
            {error && <Notice kind="error">{error}</Notice>}
            {day.hours.closed && (
               <Notice kind="warn">
                  Podle otevírací doby je v tento den zavřeno
                  {day.holiday && ` (svátek: ${day.holiday})`} — web na něj objednávky nepřijme.
               </Notice>
            )}
            {day.usesDefaults && (
               <Notice kind="ok">
                  Tento den nemá vlastní plán, platí pro něj {DEFAULT_DAY_TITLE}. Když tu něco
                  změníte a uložíte, bude se lišit jen tento den.
               </Notice>
            )}
            {isUnplanned && (
               <Notice kind="warn">
                  Tento den zatím není otevřený. Vyplňte kusy a uložte — tím se otevře pro
                  objednávky. Aby se dny otevíraly samy, nastavte {DEFAULT_DAY_TITLE}.
               </Notice>
            )}
            <div class="card">
               <div class="day-options">
                  <div class="field">
                     <label class="field__label" htmlFor="day-deadline">
                        Uzávěrka objednávek
                     </label>
                     <input
                        class="field__input"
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
                     <FieldError fieldKey="orderDeadline" message={fields.errors.orderDeadline} />
                  </div>
                  <div class="field field--grow">
                     <label class="field__label" htmlFor="day-note">
                        Poznámka ke dni
                     </label>
                     <input
                        class="field__input"
                        id="day-note"
                        maxLength={300}
                        placeholder="např. Rohlíky pečeme 3× denně"
                        value={note}
                        onInput={(event) => setNote(event.currentTarget.value)}
                     />
                  </div>
                  <label class="toggle" htmlFor="day-closed">
                     <input
                        id="day-closed"
                        type="checkbox"
                        checked={isClosed}
                        onChange={(event) => setIsClosed(event.currentTarget.checked)}
                     />
                     Zavřeno (nepéct, neobjednávat)
                  </label>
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
            </div>
         </form>
      </>
   );
};

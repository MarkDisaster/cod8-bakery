import type { PickupWindow } from '@lembas/shared/api/types';
import type { FieldErrors } from '@lembas/shared/hooks/useFieldErrors';
import { PHONE_PATTERN } from '@lembas/shared/utils/phone';

import { FieldError } from '@/components/ui/FieldError';
import type { Customer } from '@/features/new-order/utils/orderState';
import { cn } from '@/utils/cn';

export type CustomerFieldsProps = {
   pickupWindows: PickupWindow[];
   fields: FieldErrors;
   customer: Customer;
   onChange: (change: Partial<Customer>, event: Event) => void;
   /**
    * Where the fields are: a row of the screen's sticky header on wide screens (outside the
    * `<form>`, joined to it by `formId`), or a card in the form's body on narrow ones.
    */
   placement: 'toolbar' | 'card';
   formId?: string;
};

/** Controlled, so the values survive moving between placements. */
export const CustomerFields = ({
   pickupWindows,
   fields,
   customer,
   onChange,
   placement,
   formId,
}: CustomerFieldsProps) => {
   const isToolbar = placement === 'toolbar';
   const labelClass = cn('field__label', isToolbar && 'field__label--inverse');
   const fieldClass = cn('field', isToolbar ? 'toolbar__field' : 'field--grow');

   const pickup = (
      <fieldset class={cn('field field--fieldset', !isToolbar && 'field--spaced')}>
         <legend class={cn(labelClass, 'field__legend')}>Vyzvedne</legend>
         <div class="choice-group">
            {pickupWindows.map((window) => (
               <label class={cn('chip chip--choice', isToolbar && 'chip--inverse')} key={window.id}>
                  <input
                     class="chip__input"
                     type="radio"
                     name="pickupWindow"
                     form={formId}
                     value={window.id}
                     checked={customer.pickupWindow === window.id}
                     required
                     onInput={(event) => onChange({ pickupWindow: window.id }, event)}
                  />
                  {window.label}
               </label>
            ))}
         </div>
         <FieldError fieldKey="pickupWindow" message={fields.errors.pickupWindow} />
      </fieldset>
   );

   const contact = (
      <>
         <div class={fieldClass}>
            <label class={labelClass} htmlFor="customer-name">
               Jméno
            </label>
            <input
               class="field__input"
               id="customer-name"
               name="customerName"
               form={formId}
               value={customer.customerName}
               required
               minLength={2}
               autoComplete="off"
               data-error="Vyplňte jméno, aspoň 2 znaky."
               onInput={(event) => onChange({ customerName: event.currentTarget.value }, event)}
               {...fields.describe('customerName')}
            />
            <FieldError fieldKey="customerName" message={fields.errors.customerName} />
         </div>
         <div class={fieldClass}>
            <label class={labelClass} htmlFor="customer-phone">
               Telefon
            </label>
            <input
               class="field__input"
               id="customer-phone"
               name="phone"
               form={formId}
               type="tel"
               value={customer.phone}
               required
               autoComplete="off"
               placeholder="např. 602 123 456"
               pattern={PHONE_PATTERN}
               data-error="Vyplňte platný telefon, např. 602 123 456."
               onInput={(event) => onChange({ phone: event.currentTarget.value }, event)}
               {...fields.describe('phone')}
            />
            <FieldError fieldKey="phone" message={fields.errors.phone} />
         </div>
         <div
            class={cn('field', isToolbar ? 'toolbar__field toolbar__field--note' : 'field--wide')}
         >
            <label class={labelClass} htmlFor="order-note">
               Poznámka
            </label>
            <input
               id="order-note"
               class="field__input"
               name="note"
               form={formId}
               value={customer.note}
               maxLength={500}
               onInput={(event) => onChange({ note: event.currentTarget.value }, event)}
            />
         </div>
      </>
   );

   if (isToolbar) {
      return (
         <div class="toolbar__customer" role="group" aria-label="Zákazník">
            {pickup}
            {contact}
         </div>
      );
   }

   return (
      <section class="card" aria-labelledby="order-customer">
         <h2 id="order-customer" class="card__title">
            Zákazník
         </h2>
         {pickup}
         <div class="day-options">{contact}</div>
      </section>
   );
};

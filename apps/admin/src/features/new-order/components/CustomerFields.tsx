import type { PickupWindow } from '@lembas/shared/api/types';
import type { FieldErrors } from '@lembas/shared/hooks/useFieldErrors';
import { PHONE_PATTERN } from '@lembas/shared/utils/phone';

import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { FieldError } from '@/components/ui/FieldError';
import { Input } from '@/components/ui/Input';
import { RadioChip } from '@/components/ui/RadioChip';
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
   const fieldClass = isToolbar ? 'toolbar__field' : 'field--grow';

   const pickup = (
      <fieldset class={cn('field field--fieldset', !isToolbar && 'field--spaced')}>
         <legend class="field__label field__legend">Vyzvedne</legend>
         <div class="choice-group">
            {pickupWindows.map((window) => (
               <RadioChip
                  key={window.id}
                  name="pickupWindow"
                  form={formId}
                  value={window.id}
                  checked={customer.pickupWindow === window.id}
                  required
                  onInput={(event) => onChange({ pickupWindow: window.id }, event)}
               >
                  {window.label}
               </RadioChip>
            ))}
         </div>
         <FieldError fieldKey="pickupWindow" message={fields.errors.pickupWindow} />
      </fieldset>
   );

   const contact = (
      <>
         <Field
            label="Jméno"
            htmlFor="customer-name"
            errorKey="customerName"
            error={fields.errors.customerName}
            class={fieldClass}
         >
            <Input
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
         </Field>
         <Field
            label="Telefon"
            htmlFor="customer-phone"
            errorKey="phone"
            error={fields.errors.phone}
            class={fieldClass}
         >
            <Input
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
         </Field>
         <Field
            label="Poznámka"
            htmlFor="order-note"
            class={isToolbar ? 'toolbar__field toolbar__field--note' : 'field--wide'}
         >
            <Input
               id="order-note"
               name="note"
               form={formId}
               value={customer.note}
               maxLength={500}
               onInput={(event) => onChange({ note: event.currentTarget.value }, event)}
            />
         </Field>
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
      <Card as="section" variant="subtle" aria-labelledby="order-customer">
         <h2 id="order-customer" class="card__title">
            Zákazník
         </h2>
         {pickup}
         <div class="day-options">{contact}</div>
      </Card>
   );
};

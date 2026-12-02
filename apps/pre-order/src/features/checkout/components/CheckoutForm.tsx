import { ApiError } from '@lembas/shared/api/apiError';
import type { PickupWindow } from '@lembas/shared/api/types';
import { useFieldErrors } from '@lembas/shared/hooks/useFieldErrors';
import { PHONE_PATTERN } from '@lembas/shared/utils/phone';
import type { TargetedSubmitEvent } from 'preact';
import { useState } from 'preact/hooks';

import { FieldError } from '@/components/ui/FieldError';
import type { ShopInfo } from '@/config/config';
import { CloseButton } from '@/features/checkout/components/CloseButton';
import { OrderSummary } from '@/features/checkout/components/OrderSummary';
import {
   forgetCustomer,
   readRememberedCustomer,
   rememberCustomer,
} from '@/features/checkout/utils/rememberedCustomer';
import type { OrderActions } from '@/store/orderActions';
import type { CartLine } from '@/store/types';
import { errorMessage } from '@/utils/errors';
import { formatPickupDayLabel } from '@/utils/format';

const checkoutMeta = (day: string, address: string) => `${day} · vyzvednutí v ${address}`;

const retentionNote = (days: number | undefined) =>
   `Jméno, telefon a e-mail použijeme jen k vyřízení této objednávky a ${
      days === undefined ? 'poté' : `po ${days} ${days === 1 ? 'dni' : 'dnech'}`
   } je smažeme.`;

const readField = (data: FormData, name: string) => String(data.get(name) ?? '');

export type CheckoutFormProps = {
   date: string;
   lines: CartLine[];
   pickupWindows: PickupWindow[];
   shop: ShopInfo;
   retentionDays?: number;
   actions: OrderActions;
};

export const CheckoutForm = ({
   date,
   lines,
   pickupWindows,
   shop,
   retentionDays,
   actions,
}: CheckoutFormProps) => {
   const [isSubmitting, setIsSubmitting] = useState(false);
   const [error, setError] = useState<string | null>(null);
   const fields = useFieldErrors();
   const [remembered] = useState(readRememberedCustomer);

   const handleSubmit = async (event: TargetedSubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!fields.validate(form)) {
         return;
      }
      const data = new FormData(form);
      setIsSubmitting(true);
      setError(null);
      const customer = {
         customerName: readField(data, 'customerName'),
         phone: readField(data, 'phone'),
         email: readField(data, 'email'),
      };
      try {
         await actions.placeOrder({
            ...customer,
            note: readField(data, 'note'),
            pickupWindow: readField(data, 'pickupWindow'),
            website: readField(data, 'website'),
         });
         if (data.has('remember')) {
            rememberCustomer(customer);
         } else {
            forgetCustomer();
         }
      } catch (submitError) {
         const fieldErrors = submitError instanceof ApiError ? submitError.fieldErrors : {};
         if (Object.keys(fieldErrors).length > 0) {
            fields.show(form, fieldErrors);
         } else {
            setError(errorMessage(submitError));
         }
         setIsSubmitting(false);
      }
   };

   return (
      <div class="po-dialog__body">
         <CloseButton onClick={actions.closeCheckout} />
         <h2 id="po-dialog-title" class="po-dialog__title">
            Dokončení rezervace
         </h2>
         <p class="po-meta">{checkoutMeta(formatPickupDayLabel(date), shop.pickupAddress)}</p>
         <OrderSummary lines={lines} />
         <form noValidate onSubmit={handleSubmit} onInput={fields.clear}>
            <fieldset class="po-field">
               <legend class="po-field__legend">
                  Kdy si pečivo vyzvednete?{' '}
                  <small class="po-field__hint">(ať víme, co péct do první várky)</small>
               </legend>
               <div class="po-windows">
                  {pickupWindows.map((window, index) => (
                     <label class="po-window" key={window.id}>
                        <input
                           class="po-window__input"
                           type="radio"
                           name="pickupWindow"
                           value={window.id}
                           required
                           defaultChecked={index === 0}
                        />
                        <span class="po-window__label">{window.label}</span>
                     </label>
                  ))}
               </div>
               <FieldError fieldKey="pickupWindow" message={fields.errors.pickupWindow} />
            </fieldset>
            <div class="po-row">
               <div class="po-field po-row__cell">
                  <label class="po-field__label po-row__label" htmlFor="po-name">
                     Vaše jméno
                  </label>
                  <input
                     class="po-field__input"
                     id="po-name"
                     name="customerName"
                     required
                     minLength={2}
                     maxLength={100}
                     autoComplete="name"
                     defaultValue={remembered?.customerName}
                     autoFocus
                     data-error="Vyplňte jméno, aspoň 2 znaky."
                     {...fields.describe('customerName')}
                  />
                  <FieldError fieldKey="customerName" message={fields.errors.customerName} />
               </div>
               <div class="po-field po-row__cell">
                  <label class="po-field__label po-row__label" htmlFor="po-phone">
                     Telefon{' '}
                     <small class="po-field__hint">(kdybychom vás potřebovali zastihnout)</small>
                  </label>
                  <input
                     class="po-field__input"
                     id="po-phone"
                     name="phone"
                     type="tel"
                     required
                     autoComplete="tel"
                     inputMode="tel"
                     placeholder="např. 777 123 456"
                     defaultValue={remembered?.phone}
                     pattern={PHONE_PATTERN}
                     data-error="Vyplňte platný telefon, např. 777 123 456."
                     {...fields.describe('phone')}
                  />
                  <FieldError fieldKey="phone" message={fields.errors.phone} />
               </div>
            </div>
            <div class="po-field">
               <label class="po-field__label" htmlFor="po-email">
                  E-mail <small class="po-field__hint">(nepovinné — pošleme potvrzení)</small>
               </label>
               <input
                  class="po-field__input"
                  id="po-email"
                  name="email"
                  type="email"
                  maxLength={254}
                  autoComplete="email"
                  defaultValue={remembered?.email}
                  data-error="Zadejte platný e-mail, např. jana@seznam.cz."
                  {...fields.describe('email')}
               />
               <FieldError fieldKey="email" message={fields.errors.email} />
            </div>
            <label class="po-remember">
               <input
                  class="po-remember__checkbox"
                  type="checkbox"
                  name="remember"
                  defaultChecked={remembered !== null}
               />
               <span class="po-remember__text">
                  Zapamatovat si mě příště
                  <small class="po-remember__hint">
                     jméno, telefon a e-mail, jen v tomto prohlížeči
                  </small>
               </span>
            </label>
            <div class="po-field">
               <label class="po-field__label" htmlFor="po-note">
                  Poznámka <small class="po-field__hint">(nepovinné)</small>
               </label>
               <textarea
                  class="po-field__input po-field__input--multiline"
                  id="po-note"
                  name="note"
                  maxLength={500}
                  placeholder="např. chleba nakrájet"
               />
            </div>
            {/* Honeypot for bots: hidden from people and assistive tech, left empty by humans. */}
            <input
               class="po-visually-hidden"
               name="website"
               tabIndex={-1}
               autoComplete="off"
               aria-hidden="true"
            />
            <div role="alert">{error && <p class="po-error">{error}</p>}</div>
            <button
               type="submit"
               class="po-button po-button--dark po-button--wide"
               // Nothing left to send once a stock refresh has taken the last line out of the cart.
               disabled={isSubmitting || lines.length === 0}
            >
               {isSubmitting ? 'Odesílám…' : 'Zamluvit v pekárně'}
            </button>
            <p class="po-footnote">Platíte hotově nebo kartou až při vyzvednutí.</p>
            <p class="po-footnote">
               {retentionNote(retentionDays)}
               {shop.privacyUrl && (
                  <>
                     {' '}
                     <a
                        class="po-footnote__link"
                        href={shop.privacyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                     >
                        Zásady ochrany osobních údajů
                     </a>
                  </>
               )}
            </p>
         </form>
      </div>
   );
};

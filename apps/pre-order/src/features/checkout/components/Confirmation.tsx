import { formatPrice } from '@lembas/shared/utils/format';
import { useEffect, useRef } from 'preact/hooks';

import type { ShopInfo } from '@/config/config';
import { CloseButton } from '@/features/checkout/components/CloseButton';
import { OrderSummary } from '@/features/checkout/components/OrderSummary';
import type { CheckoutDone } from '@/store/types';
import { formatPickupDayLabel } from '@/utils/format';

const orderNumberTitle = (number: string) => `Objednávka č. ${number}`;

const pickupDetails = (day: string, window: string, address: string) =>
   `${day} mezi ${window} h · ${address}`;

const paymentNote = (total: string, phone: string) =>
   `Platíte ${total} při vyzvednutí — stačí říct jméno. Kdybyste nemohli přijít, zavolejte prosím na ${phone}.`;

export type ConfirmationProps = {
   checkout: CheckoutDone;
   shop: ShopInfo;
   onClose: () => void;
};

export const Confirmation = ({ checkout, shop, onClose }: ConfirmationProps) => {
   const { order, lines, pickupWindows } = checkout;
   const titleRef = useRef<HTMLHeadingElement>(null);

   // The form that had focus is gone; start reading the confirmation from its heading.
   useEffect(() => {
      titleRef.current?.focus();
   }, []);

   const windowLabel =
      pickupWindows.find((window) => window.id === order.pickupWindow)?.label ?? order.pickupWindow;

   return (
      <div class="po-dialog__body po-dialog__body--done">
         <CloseButton onClick={onClose} />
         <h2 id="po-dialog-title" class="po-dialog__title" ref={titleRef} tabIndex={-1}>
            Máme to zapsané
         </h2>
         <p class="po-dialog__order-number">{orderNumberTitle(order.number)}</p>
         <p class="po-meta">
            {pickupDetails(formatPickupDayLabel(order.date), windowLabel, shop.pickupAddress)}
         </p>
         <OrderSummary lines={lines} />
         <p class="po-footnote">{paymentNote(formatPrice(order.total), shop.phone)}</p>
         <button type="button" class="po-button po-button--dark po-button--wide" onClick={onClose}>
            Hotovo
         </button>
      </div>
   );
};

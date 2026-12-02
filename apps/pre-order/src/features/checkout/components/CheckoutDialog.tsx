import { useEffect, useRef } from 'preact/hooks';

import type { ShopInfo } from '@/config/config';
import { CheckoutForm } from '@/features/checkout/components/CheckoutForm';
import { Confirmation } from '@/features/checkout/components/Confirmation';
import type { AppState } from '@/store/appStore';
import type { OrderActions } from '@/store/orderActions';

export type CheckoutDialogProps = {
   state: AppState;
   actions: OrderActions;
   shop: ShopInfo;
};

export const CheckoutDialog = ({ state, actions, shop }: CheckoutDialogProps) => {
   const dialogRef = useRef<HTMLDialogElement>(null);
   const checkout = state.checkout.value;
   const selectedDate = state.selectedDate.value;

   useEffect(() => {
      const dialog = dialogRef.current;
      if (checkout && !dialog?.open) {
         dialog?.showModal();
      } else if (!checkout && dialog?.open) {
         dialog.close();
      }
   }, [checkout]);

   // Fallback for browsers without `closedby`.
   useEffect(() => {
      const dialog = dialogRef.current;
      if (!dialog || 'closedBy' in HTMLDialogElement.prototype) {
         return;
      }
      const isOnBackdrop = (event: MouseEvent) => {
         if (event.target !== dialog) {
            return false;
         }
         const box = dialog.getBoundingClientRect();
         return (
            event.clientX < box.left ||
            event.clientX > box.right ||
            event.clientY < box.top ||
            event.clientY > box.bottom
         );
      };
      // Close only when press and release both hit the backdrop, so a drag-select does not dismiss.
      let pressedOnBackdrop = false;
      const handlePointerDown = (event: PointerEvent) => {
         pressedOnBackdrop = isOnBackdrop(event);
      };
      const handleClick = (event: MouseEvent) => {
         if (pressedOnBackdrop && isOnBackdrop(event)) {
            dialog.close();
         }
         pressedOnBackdrop = false;
      };
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('click', handleClick);
      return () => {
         dialog.removeEventListener('pointerdown', handlePointerDown);
         dialog.removeEventListener('click', handleClick);
      };
   }, []);

   return (
      <dialog
         ref={dialogRef}
         class="po-dialog"
         closedby="any"
         aria-labelledby="po-dialog-title"
         onClose={actions.closeCheckout}
      >
         {checkout?.stage === 'form' && selectedDate && (
            <CheckoutForm
               date={selectedDate}
               lines={state.cartLines.value}
               pickupWindows={state.availability.value?.pickupWindows ?? []}
               shop={shop}
               retentionDays={state.retentionDays.value}
               actions={actions}
            />
         )}
         {checkout?.stage === 'done' && (
            <Confirmation checkout={checkout} shop={shop} onClose={actions.closeCheckout} />
         )}
      </dialog>
   );
};

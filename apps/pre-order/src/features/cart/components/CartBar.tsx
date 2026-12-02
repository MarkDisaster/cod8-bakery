import { formatPrice } from '@lembas/shared/utils/format';

import type { AppState } from '@/store/appStore';
import { sumLines } from '@/store/appStore';
import type { OrderActions } from '@/store/orderActions';

const cartSummary = (pieces: number, price: string) => `Vybráno: ${pieces} ks · ${price}`;

export type CartBarProps = {
   state: AppState;
   actions: OrderActions;
};

export const CartBar = ({ state, actions }: CartBarProps) => {
   const lines = state.cartLines.value;
   const pieces = lines.reduce((sum, line) => sum + line.quantity, 0);
   const isVisible = pieces > 0;
   const summary = cartSummary(pieces, formatPrice(sumLines(lines)));

   // The bar is inert while hidden, and an inert subtree is not announced: the status lives
   // outside it, always mounted, so only its text changes.
   return (
      <>
         <div
            class={`po-cart ${isVisible ? 'po-cart--visible' : ''}`}
            role="region"
            aria-label="Vybrané pečivo"
            inert={!isVisible}
         >
            <span class="po-cart__summary">{summary}</span>
            <button type="button" class="po-button" onClick={actions.openCheckout}>
               Dokončit rezervaci →
            </button>
         </div>
         <p class="po-visually-hidden" role="status">
            {isVisible ? summary : ''}
         </p>
      </>
   );
};

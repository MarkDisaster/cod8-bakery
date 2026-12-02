import { formatPrice } from '@lembas/shared/utils/format';
import type { Ref } from 'preact';

import type { CartLine, OrderProduct } from '@/features/new-order/utils/orderState';

export type OrderSummaryProps = {
   lines: CartLine[];
   total: number;
   pieces: number;
   /** Read out politely after each change of the order. */
   announcement: string;
   headingRef: Ref<HTMLHeadingElement>;
   onChange: (product: OrderProduct, quantity: number) => void;
   onRemove: (product: OrderProduct) => void;
};

export const OrderSummary = ({
   lines,
   total,
   pieces,
   announcement,
   headingRef,
   onChange,
   onRemove,
}: OrderSummaryProps) => (
   <section
      id="order-summary"
      class="card card--inverse receipt"
      aria-labelledby="order-summary-title"
   >
      <h2 id="order-summary-title" ref={headingRef} tabIndex={-1} class="receipt__title">
         Objednávka
      </h2>
      <p class="visually-hidden" aria-live="polite">
         {announcement}
      </p>
      {lines.length === 0 ? (
         <p class="muted">Zatím nic. Vyberte kategorii a přidejte pečivo.</p>
      ) : (
         <ul class="receipt__lines">
            {lines.map(({ product, quantity }) => (
               <li key={product.productId} class="receipt__line">
                  <span class="receipt__name">{product.webName}</span>
                  <span class="receipt__price">{formatPrice(quantity * product.price)}</span>
                  <div class="stepper stepper--small">
                     <button
                        type="button"
                        class="stepper__btn"
                        aria-label={`Méně – ${product.webName}`}
                        disabled={quantity <= 1}
                        onClick={() => onChange(product, quantity - 1)}
                     >
                        −
                     </button>
                     <span class="stepper__value">
                        {quantity}
                        <span class="visually-hidden"> ks</span>
                     </span>
                     <button
                        type="button"
                        class="stepper__btn"
                        aria-label={`Více – ${product.webName}`}
                        disabled={quantity >= product.remaining}
                        onClick={() => onChange(product, quantity + 1)}
                     >
                        +
                     </button>
                  </div>
                  <button
                     type="button"
                     class="btn btn--cancel receipt__remove"
                     aria-label={`Odebrat ${product.webName}`}
                     onClick={() => onRemove(product)}
                  >
                     Odebrat
                  </button>
               </li>
            ))}
         </ul>
      )}
      <p class="receipt__total">
         <span>Celkem {pieces} ks</span>
         <b class="receipt__total-value">{formatPrice(total)}</b>
      </p>
   </section>
);

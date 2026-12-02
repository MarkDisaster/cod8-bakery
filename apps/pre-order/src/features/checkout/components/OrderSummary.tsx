import { formatPrice } from '@lembas/shared/utils/format';

import { sumLines } from '@/store/appStore';
import type { CartLine } from '@/store/types';

export type OrderSummaryProps = {
   lines: CartLine[];
};

export const OrderSummary = ({ lines }: OrderSummaryProps) => (
   <div class="po-summary">
      <ul class="po-summary__list">
         {lines.map((line) => (
            <li class="po-summary__item" key={line.product.productId}>
               <span>
                  {line.quantity}× {line.product.webName}
               </span>
               <span>{formatPrice(line.quantity * line.product.price)}</span>
            </li>
         ))}
         <li class="po-summary__item po-summary__item--total">
            <span>Celkem</span>
            <span>{formatPrice(sumLines(lines))}</span>
         </li>
      </ul>
   </div>
);

import { formatPrice } from '@lembas/shared/utils/format';
import { formatPhone } from '@lembas/shared/utils/phone';

import type { OrderStatus, PickupOrder } from '@/api/types';
import { orderTotal, pickupTime } from '@/features/pickup/utils/pickupOrders';
import { cn } from '@/utils/cn';

const cancelQuestion = (name: string) =>
   `Zrušit objednávku: ${name}? Pečivo se uvolní pro další zákazníky.`;

const deleteQuestion = (name: string) =>
   `Smazat objednávku včetně jména a telefonu: ${name}? Nelze vrátit.`;

export type OrderCardProps = {
   order: PickupOrder;
   windowLabel: string;
   /** A change of this order is on its way to the server: its buttons wait for the answer. */
   isBusy: boolean;
   onStatusChange: (status: OrderStatus) => void;
   onDelete: () => void;
};

export const OrderCard = ({
   order,
   windowLabel,
   isBusy,
   onStatusChange,
   onDelete,
}: OrderCardProps) => {
   const total = orderTotal(order);
   const isPending = order.status === 'pending';

   return (
      <div class={cn('card order', !isPending && 'order--done')} aria-busy={isBusy}>
         <div class="order__info">
            <div class="order__head">
               <h3 class="order__title">{order.customerName}</h3>
               <span class="badge badge--time">{pickupTime(windowLabel)}</span>
               <span class="badge badge--price">{formatPrice(total)}</span>
               {order.status === 'picked_up' && <span class="badge badge--picked-up">vydáno</span>}
               {order.status === 'cancelled' && <span class="badge badge--cancelled">zrušeno</span>}
            </div>
            <ul class="order__meta">
               <li class="order__meta-item">{formatPhone(order.phone)}</li>
               <li class="order__meta-item">{order.source === 'web' ? 'web' : 'telefon'}</li>
               <li class="order__meta-item">č. {order.number}</li>
            </ul>
            {order.note && <div class="order__note">Pozn.: {order.note}</div>}
         </div>
         <div class="order__actions">
            {isPending ? (
               <>
                  <button
                     type="button"
                     class="btn order__action order__action--main"
                     disabled={isBusy}
                     onClick={() => onStatusChange('picked_up')}
                  >
                     Vydáno
                  </button>
                  <button
                     type="button"
                     class="btn btn--cancel order__action"
                     disabled={isBusy}
                     onClick={() =>
                        confirm(cancelQuestion(order.customerName)) && onStatusChange('cancelled')
                     }
                  >
                     Zrušit
                  </button>
               </>
            ) : (
               <button
                  type="button"
                  class="btn btn--secondary order__action"
                  disabled={isBusy}
                  onClick={() => onStatusChange('pending')}
               >
                  Vrátit
               </button>
            )}
            {order.status === 'cancelled' && (
               <button
                  type="button"
                  class="btn btn--danger order__action"
                  disabled={isBusy}
                  onClick={() => confirm(deleteQuestion(order.customerName)) && onDelete()}
               >
                  Smazat
               </button>
            )}
         </div>
         <ul class="order__items">
            {order.items.map((item) => (
               <li key={item.productId} class="order__item">
                  {item.quantity}× {item.name}
               </li>
            ))}
         </ul>
      </div>
   );
};

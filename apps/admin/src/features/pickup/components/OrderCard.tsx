import { formatPrice } from '@lembas/shared/utils/format';
import { formatPhone } from '@lembas/shared/utils/phone';

import type { OrderStatus, PickupOrder } from '@/api/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { orderTotal, pickupTime } from '@/features/pickup/utils/pickupOrders';
import type { PickupView } from '@/features/pickup/utils/pickupView';
import { cn } from '@/utils/cn';

const cancelQuestion = (name: string) =>
   `Zrušit objednávku: ${name}? Pečivo se uvolní pro další zákazníky.`;

const deleteQuestion = (name: string) =>
   `Smazat objednávku včetně jména a telefonu: ${name}? Nelze vrátit.`;

export type OrderCardProps = {
   order: PickupOrder;
   windowLabel: string;
   /** A row of the list, or a card of the grid. */
   view: PickupView;
   /** A change of this order is on its way to the server: its buttons wait for the answer. */
   isBusy: boolean;
   onStatusChange: (status: OrderStatus) => void;
   onDelete: () => void;
};

export const OrderCard = ({
   order,
   windowLabel,
   view,
   isBusy,
   onStatusChange,
   onDelete,
}: OrderCardProps) => {
   const total = orderTotal(order);
   const isPending = order.status === 'pending';

   return (
      <article
         class={cn('order', view === 'cards' && 'card', !isPending && 'order--done')}
         aria-busy={isBusy}
      >
         <div class="order__body">
            <div class="order__main">
               <div class="order__head">
                  <h3 class="order__title">{order.customerName}</h3>
                  {order.status === 'picked_up' && <Badge variant="success">vydáno</Badge>}
                  {order.status === 'cancelled' && <Badge variant="danger">zrušeno</Badge>}
               </div>
               <ul class="order__meta">
                  <li class="order__meta-item">{formatPhone(order.phone)}</li>
                  <li class="order__meta-item">{order.source === 'web' ? 'web' : 'telefon'}</li>
                  <li class="order__meta-item">č. {order.number}</li>
               </ul>
               <ul class="order__items">
                  {order.items.map((item) => (
                     <li key={item.productId} class="order__item">
                        {item.quantity}× {item.name}
                     </li>
                  ))}
               </ul>
               {order.note && <p class="order__note">Pozn.: {order.note}</p>}
            </div>
            <div class="order__badges">
               <Badge variant="neutral">{pickupTime(windowLabel)}</Badge>
               <Badge variant="accent">{formatPrice(total)}</Badge>
            </div>
            <div class="order__actions">
               {isPending ? (
                  <>
                     <Button
                        variant="success"
                        class="order__action order__action--main"
                        disabled={isBusy}
                        onClick={() => onStatusChange('picked_up')}
                     >
                        Vydáno
                     </Button>
                     <Button
                        variant="soft-danger"
                        class="order__action"
                        disabled={isBusy}
                        onClick={() =>
                           confirm(cancelQuestion(order.customerName)) &&
                           onStatusChange('cancelled')
                        }
                     >
                        Zrušit
                     </Button>
                  </>
               ) : (
                  <Button
                     variant="secondary"
                     class="order__action"
                     disabled={isBusy}
                     onClick={() => onStatusChange('pending')}
                  >
                     Vrátit
                  </Button>
               )}
               {order.status === 'cancelled' && (
                  <Button
                     variant="danger"
                     class="order__action"
                     disabled={isBusy}
                     onClick={() => confirm(deleteQuestion(order.customerName)) && onDelete()}
                  >
                     Smazat
                  </Button>
               )}
            </div>
         </div>
      </article>
   );
};

import { useEffect, useRef } from 'preact/hooks';

import type { Cart, CategoryGroup } from '@/features/new-order/utils/orderState';
import { piecesLeftToAdd } from '@/features/new-order/utils/orderState';
import { plural } from '@/utils/plural';

const orderableCount = (count: number) =>
   count === 0
      ? 'nic k objednání'
      : `${count} ${plural(count, ['položka', 'položky', 'položek'])} k objednání`;

export type CategoryGridProps = {
   groups: CategoryGroup[];
   cart: Cart;
   /** The category just left; its card gets the focus back. */
   returnFocusTo: string | null;
   onOpen: (name: string) => void;
};

export const CategoryGrid = ({ groups, cart, returnFocusTo, onOpen }: CategoryGridProps) => {
   const returnRef = useRef<HTMLButtonElement>(null);

   useEffect(() => {
      returnRef.current?.focus();
   }, []);

   return (
      <section aria-labelledby="order-categories">
         <h2 id="order-categories" class="sale-heading">
            Kategorie
         </h2>
         <ul class="sale-grid sale-grid--categories">
            {groups.map(({ name, products }) => {
               const orderable = products.filter(
                  (product) => piecesLeftToAdd(product, cart) > 0,
               ).length;
               return (
                  <li key={name}>
                     <button
                        type="button"
                        ref={name === returnFocusTo ? returnRef : undefined}
                        class="sale-tile sale-tile--category"
                        onClick={() => onOpen(name)}
                     >
                        <span class="sale-tile__name">{name}</span>
                        <span class="sale-tile__meta">{orderableCount(orderable)}</span>
                     </button>
                  </li>
               );
            })}
         </ul>
      </section>
   );
};

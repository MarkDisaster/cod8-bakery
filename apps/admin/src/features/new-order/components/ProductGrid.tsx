import { useEffect, useRef } from 'preact/hooks';

import { ProductCard } from '@/features/new-order/components/ProductCard';
import type { Cart, CategoryGroup, OrderProduct } from '@/features/new-order/utils/orderState';

export type ProductGridProps = {
   group: CategoryGroup;
   cart: Cart;
   onBack: () => void;
   onChange: (product: OrderProduct, quantity: number) => void;
};

export const ProductGrid = ({ group, cart, onBack, onChange }: ProductGridProps) => {
   const headingRef = useRef<HTMLHeadingElement>(null);

   // Entering a category: screen readers start at its name, the next Tab reaches its products.
   useEffect(() => {
      headingRef.current?.focus();
   }, []);

   return (
      <section aria-labelledby="order-category">
         <div class="sale-back">
            <button type="button" class="sale-back__btn" onClick={onBack}>
               <span class="sale-back__icon" aria-hidden="true">
                  ‹
               </span>{' '}
               Kategorie
            </button>
            <h2 id="order-category" ref={headingRef} tabIndex={-1} class="sale-back__title">
               {group.name}
            </h2>
         </div>
         <div class="sale-grid sale-grid--products">
            {group.products.map((product) => (
               <ProductCard
                  key={product.productId}
                  product={product}
                  inOrder={cart[product.productId] ?? 0}
                  onChange={(quantity) => onChange(product, quantity)}
               />
            ))}
         </div>
      </section>
   );
};

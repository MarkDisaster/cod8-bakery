import { formatPrice } from '@lembas/shared/utils/format';
import type { TargetedKeyboardEvent } from 'preact';
import { useRef, useState } from 'preact/hooks';

import type { OrderProduct } from '@/features/new-order/utils/orderState';
import { piecesFromText } from '@/features/new-order/utils/orderState';
import { cn } from '@/utils/cn';

const piecesLeft = (count: number) => `zbývá ${count}`;

export type ProductCardProps = {
   product: OrderProduct;
   inOrder: number;
   /** Sets the pieces in the order; 0 takes the product out. */
   onChange: (quantity: number) => void;
};

/**
 * A tap adds a piece. Once the product is in the order the tile shows its pieces with − and +,
 * and the number can be typed — fifty rolls are not fifty taps.
 */
export const ProductCard = ({ product, inOrder, onChange }: ProductCardProps) => {
   // What is being typed, so the field can be empty meanwhile; null shows the order's number.
   const [draft, setDraft] = useState<string | null>(null);
   const addRef = useRef<HTMLButtonElement>(null);
   const canAdd = Math.max(0, product.remaining - inOrder);
   const inputId = `qty-${product.productId}`;
   const nameId = `product-${product.productId}`;

   let availability = piecesLeft(canAdd);
   if (product.remaining === 0) {
      availability = 'vyprodáno';
   } else if (canAdd === 0) {
      availability = 'vše v objednávce';
   }

   const handleInput = (text: string) => {
      const pieces = piecesFromText(text, product.remaining);
      if (pieces === null) {
         setDraft(text);
         return;
      }
      onChange(pieces);
      // More than the day has left: the field shows what the order took.
      setDraft(pieces === Number.parseInt(text, 10) ? text : String(pieces));
   };

   // Enter in the quantity finishes typing instead of submitting the whole order.
   const handleKeyDown = (event: TargetedKeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
         event.preventDefault();
         event.currentTarget.blur();
      }
   };

   const handleRemoveOne = () => {
      onChange(inOrder - 1);
      // The last piece takes − away with it; the focus goes to the tile instead of being lost.
      if (inOrder === 1) {
         addRef.current?.focus();
      }
   };

   return (
      <article
         class={cn('sale-tile sale-tile--product', inOrder > 0 && 'sale-tile--chosen')}
         aria-labelledby={nameId}
      >
         <button
            ref={addRef}
            type="button"
            class="sale-tile__add"
            disabled={canAdd === 0}
            onClick={() => onChange(inOrder + 1)}
         >
            <span id={nameId} class="sale-tile__name">
               {product.webName}
            </span>
            <span class="sale-tile__facts">
               <span class="sale-tile__price">{formatPrice(product.price)}</span>
               <span>{availability}</span>
            </span>
            <span class="visually-hidden"> – přidat 1 kus</span>
         </button>
         {inOrder > 0 && (
            <div class="stepper sale-tile__stepper">
               <button
                  type="button"
                  class="stepper__btn"
                  aria-label={`Méně – ${product.webName}`}
                  onClick={handleRemoveOne}
               >
                  −
               </button>
               <label class="visually-hidden" htmlFor={inputId}>
                  Počet kusů – {product.webName}
               </label>
               <input
                  id={inputId}
                  class="stepper__input"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  value={draft ?? String(inOrder)}
                  onInput={(event) => handleInput(event.currentTarget.value)}
                  onBlur={() => setDraft(null)}
                  onKeyDown={handleKeyDown}
               />
               <button
                  type="button"
                  class="stepper__btn"
                  aria-label={`Více – ${product.webName}`}
                  disabled={canAdd === 0}
                  onClick={() => onChange(inOrder + 1)}
               >
                  +
               </button>
            </div>
         )}
      </article>
   );
};

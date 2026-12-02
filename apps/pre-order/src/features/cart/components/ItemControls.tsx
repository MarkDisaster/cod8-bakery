import type { TargetedMouseEvent } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

import type { AppState } from '@/store/appStore';
import type { OrderActions } from '@/store/orderActions';

const addLabel = (name: string) => `Přidat ${name}`;
const nothingMoreTitle = (left: number) => `Víc už nezbývá (${left} ks)`;
const removeLabel = (name: string) => `Ubrat ${name}`;

const UNAVAILABLE_ROW_CLASS = 'po-unavailable-row';

export type ItemControlsProps = {
   state: AppState;
   actions: OrderActions;
   row: HTMLElement;
   name: string;
};

export const ItemControls = ({ state, actions, row, name }: ItemControlsProps) => {
   const addButtonRef = useRef<HTMLButtonElement>(null);
   const removedWithFocusRef = useRef(false);
   const availability = state.availability.value;
   const cart = state.cart.value;
   const product = availability?.products.find((candidate) => candidate.webName === name);
   const quantity = product ? (cart[product.productId] ?? 0) : 0;
   const isInCart = quantity > 0;
   const isBakedForCounter = Boolean(
      availability?.counterOnly.some((candidate) => candidate.webName === name),
   );
   const isBaked = Boolean(product) || isBakedForCounter;
   // A day with nothing set up in Plán pečení says nothing about what is baked: the whole price list
   // stays as it is.
   const isOfferKnown = Boolean(
      availability && (availability.products.length > 0 || availability.counterOnly.length > 0),
   );

   useEffect(() => {
      row.classList.toggle(UNAVAILABLE_ROW_CLASS, isOfferKnown && !isBaked);
   }, [row, isOfferKnown, isBaked]);

   // "−" hides with the last piece; focus that was on it moves on to "+" instead of being lost
   // to the page. Only after the render: when that piece was the last one left, "+" is disabled
   // until then.
   useEffect(() => {
      if (!isInCart && removedWithFocusRef.current) {
         removedWithFocusRef.current = false;
         addButtonRef.current?.focus();
      }
   }, [isInCart]);

   if (!availability || !isBaked) {
      return null;
   }
   // Baked, but not to be pre-ordered (past the day's deadline, or for the counter only): no
   // control and not dimmed — the hint above the list says it's bought in the shop.
   if (!availability.isOpen || !product) {
      return null;
   }
   if (product.remaining <= 0) {
      return (
         <div class="po-controls">
            <span class="po-controls__sold-out">Vyprodáno</span>
         </div>
      );
   }

   const isAtLimit = quantity >= product.remaining;

   const removeOne = (event: TargetedMouseEvent<HTMLButtonElement>) => {
      removedWithFocusRef.current =
         quantity === 1 && document.activeElement === event.currentTarget;
      actions.changeQuantity(product.productId, -1);
   };

   // "−" and the number stay rendered, only hidden: inserted in front of "+" with the first
   // piece, Preact, matching children by position, would turn the focused "+" into "−".
   return (
      <div class={isInCart ? 'po-controls po-controls--active' : 'po-controls'}>
         <button
            type="button"
            class="po-controls__step"
            aria-label={removeLabel(product.webName)}
            hidden={!isInCart}
            onClick={removeOne}
         >
            −
         </button>
         <span class="po-controls__quantity" aria-live="polite" hidden={!isInCart}>
            {quantity}
         </span>
         <button
            ref={addButtonRef}
            type="button"
            class="po-controls__step"
            aria-label={addLabel(product.webName)}
            title={isAtLimit ? nothingMoreTitle(product.remaining) : undefined}
            disabled={isAtLimit}
            onClick={() => actions.changeQuantity(product.productId, 1)}
         >
            +
         </button>
      </div>
   );
};

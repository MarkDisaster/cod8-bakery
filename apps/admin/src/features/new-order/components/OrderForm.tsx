import { ApiError } from '@lembas/shared/api/apiError';
import type { Availability } from '@lembas/shared/api/types';
import { useFieldErrors } from '@lembas/shared/hooks/useFieldErrors';
import type { OrderAttempt } from '@lembas/shared/orders/orderAttempt';
import { nextOrderAttempt } from '@lembas/shared/orders/orderAttempt';
import { formatPrice } from '@lembas/shared/utils/format';
import type { TargetedSubmitEvent } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';

import { newOrderApi } from '@/api/endpoints/newOrder';
import { DateToolbar } from '@/components/common/DateToolbar';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { CategoryGrid } from '@/features/new-order/components/CategoryGrid';
import { CustomerFields } from '@/features/new-order/components/CustomerFields';
import { OrderSummary } from '@/features/new-order/components/OrderSummary';
import { ProductGrid } from '@/features/new-order/components/ProductGrid';
import { NEW_ORDER_TITLE } from '@/features/new-order/constants';
import type { Cart, Customer, OrderProduct } from '@/features/new-order/utils/orderState';
import {
   cartLines,
   emptyCustomer,
   groupByCategory,
   linesPieces,
   linesTotal,
   orderRequest,
   setPieces,
   withinStock,
} from '@/features/new-order/utils/orderState';
import { useIsDirty } from '@/hooks/useIsDirty';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { errorMessage } from '@/utils/errors';

const orderSavedMessage = (number: string, name: string, window: string, total: string) =>
   `Zapsáno: č. ${number}, ${name}, vyzvedne ${window} h, ${total}.`;

const FORM_ID = 'new-order-form';

/** The server answered and said no: nothing was created (a 5xx or no answer leaves that open). */
const isRefusal = (error: unknown) =>
   error instanceof ApiError && error.status !== null && error.status >= 400 && error.status < 500;

// The same query as `@media screen and (max-width: 45em)` in globals.css. Screen only, so the
// width of a printed page never switches the layout.
const NARROW_SCREEN = 'screen and (max-width: 45em)';

const orderState = (pieces: number, total: number) =>
   `V objednávce ${pieces} ks za ${formatPrice(total)}.`;

export type OrderFormProps = {
   availability: Availability;
   products: OrderProduct[];
   /** Reads the day's products again, with what is left now. */
   onRefresh: () => Promise<OrderProduct[]>;
   date: string;
   onDateChange: (date: string) => void;
   onSaved: (message: string) => void;
};

export const OrderForm = ({
   availability,
   products: initialProducts,
   onRefresh,
   date,
   onDateChange,
   onSaved,
}: OrderFormProps) => {
   const [products, setProducts] = useState(initialProducts);
   const [cart, setCart] = useState<Cart>({});
   const [openCategory, setOpenCategory] = useState<string | null>(null);
   const [lastCategory, setLastCategory] = useState<string | null>(null);
   const [announcement, setAnnouncement] = useState('');
   const [error, setError] = useState<string | null>(null);
   const [isSubmitting, setIsSubmitting] = useState(false);
   const fields = useFieldErrors();
   const [customer, setCustomer] = useState<Customer>(() =>
      emptyCustomer(availability.pickupWindows),
   );
   // Whether the customer part has been touched — with an empty cart, Cancel has nothing else
   // to clear.
   const hasTyped = useIsDirty(customer);
   // Wide screens have room for the customer in the sticky header, on its own row.
   const isNarrow = useMediaQuery(NARROW_SCREEN);
   const summaryHeadingRef = useRef<HTMLHeadingElement>(null);
   const formRef = useRef<HTMLFormElement>(null);
   // The idempotency key of the last order sent, reused by a retry (see nextOrderAttempt).
   const lastAttemptRef = useRef<OrderAttempt | null>(null);

   const groups = useMemo(() => groupByCategory(products), [products]);
   const group = groups.find(({ name }) => name === openCategory);
   const lines = cartLines(products, cart);
   const total = linesTotal(lines);
   const pieces = linesPieces(lines);
   const hasDraft = pieces > 0 || hasTyped;
   useUnsavedChanges(hasDraft);

   const updateCart = (next: Cart, change: string) => {
      setCart(next);
      const nextLines = cartLines(products, next);
      setAnnouncement(`${change} ${orderState(linesPieces(nextLines), linesTotal(nextLines))}`);
   };

   const changePieces = (product: OrderProduct, quantity: number) =>
      updateCart(
         setPieces(cart, product, quantity),
         quantity > 0 ? `${product.webName}: ${quantity} ks.` : `Odebráno: ${product.webName}.`,
      );

   const leaveCategory = () => {
      setLastCategory(openCategory);
      setOpenCategory(null);
   };

   const handleCancel = () => {
      if (pieces > 0 && !confirm('Zrušit rozepsanou objednávku?')) {
         return;
      }
      const form = formRef.current;
      if (form) {
         fields.show(form, {});
      }
      setCustomer(emptyCustomer(availability.pickupWindows));
      setCart({});
      setOpenCategory(null);
      setLastCategory(null);
      setError(null);
      setAnnouncement('Objednávka je prázdná.');
      lastAttemptRef.current = null;
   };

   // The server refused the order — usually someone took the last pieces meanwhile. The tiles
   // then show what is left now, and the order keeps what still fits.
   const refreshStock = async () => {
      try {
         const fresh = await onRefresh();
         setProducts(fresh);
         setCart((current) => withinStock(current, fresh));
      } catch {
         // The refusal itself is shown; the stock is read again with the next attempt.
      }
   };

   const handleSubmit = async (event: TargetedSubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!fields.validate(form)) {
         return;
      }
      const order = orderRequest(date, customer, lines);
      const attempt = nextOrderAttempt(order, lastAttemptRef.current);
      lastAttemptRef.current = attempt;
      setIsSubmitting(true);
      setError(null);
      try {
         const placed = await newOrderApi.placeOrder({ ...order, clientKey: attempt.clientKey });
         const windowLabel =
            availability.pickupWindows.find((window) => window.id === placed.pickupWindow)?.label ??
            '';
         onSaved(
            orderSavedMessage(
               placed.number,
               placed.customerName,
               windowLabel,
               formatPrice(placed.total),
            ),
         );
      } catch (submitError) {
         const fieldErrors = submitError instanceof ApiError ? submitError.fieldErrors : {};
         if (isRefusal(submitError)) {
            await refreshStock();
         }
         if (Object.keys(fieldErrors).length > 0) {
            fields.show(form, fieldErrors);
         } else {
            setError(errorMessage(submitError));
         }
         setIsSubmitting(false);
      }
   };

   const handleCustomerChange = (change: Partial<Customer>, event: Event) => {
      setCustomer((current) => ({ ...current, ...change }));
      fields.clear(event);
   };

   const customerFields = (placement: 'toolbar' | 'card') => (
      <CustomerFields
         pickupWindows={availability.pickupWindows}
         fields={fields}
         customer={customer}
         onChange={handleCustomerChange}
         placement={placement}
         formId={placement === 'toolbar' ? FORM_ID : undefined}
      />
   );

   return (
      <>
         {/* Wide screens: the customer gets the header's second row, under the title and the actions.
             Narrow screens: the customer is a card in the form; the title row scrolls away and only
             the total and the actions stay pinned. */}
         <DateToolbar
            title={NEW_ORDER_TITLE}
            date={date}
            onChange={onDateChange}
            class="toolbar--pin-actions"
            action={
               <>
                  <div class="toolbar__summary">
                     <span class="toolbar__summary-label">Objednávka</span>
                     <span>
                        {pieces} ks · <b>{formatPrice(total)}</b>
                     </span>
                  </div>
                  <Button
                     variant="soft-danger"
                     class="toolbar__btn"
                     disabled={!hasDraft}
                     onClick={handleCancel}
                  >
                     Zrušit
                  </Button>
                  <Button
                     class="toolbar__btn"
                     type="submit"
                     form={FORM_ID}
                     disabled={isSubmitting || pieces === 0}
                  >
                     Zapsat objednávku
                  </Button>
               </>
            }
         >
            {!isNarrow && customerFields('toolbar')}
         </DateToolbar>
         <form
            ref={formRef}
            id={FORM_ID}
            noValidate
            class="new-order"
            onSubmit={handleSubmit}
            onInput={fields.clear}
         >
            <div class="new-order__sale">
               <div>
                  {group ? (
                     <ProductGrid
                        group={group}
                        cart={cart}
                        onBack={leaveCategory}
                        onChange={changePieces}
                     />
                  ) : (
                     <CategoryGrid
                        groups={groups}
                        cart={cart}
                        returnFocusTo={lastCategory}
                        onOpen={setOpenCategory}
                     />
                  )}
               </div>
               <OrderSummary
                  lines={lines}
                  total={total}
                  pieces={pieces}
                  announcement={announcement}
                  headingRef={summaryHeadingRef}
                  onChange={changePieces}
                  onRemove={(product) => {
                     changePieces(product, 0);
                     // The line's buttons disappear with it; keep the focus inside the receipt.
                     summaryHeadingRef.current?.focus();
                  }}
               />
            </div>
            {isNarrow && customerFields('card')}
            {error && <Notice variant="error">{error}</Notice>}
         </form>
      </>
   );
};

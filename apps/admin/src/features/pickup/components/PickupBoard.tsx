import type { PickupWindow } from '@lembas/shared/api/types';
import { useEffect, useRef, useState } from 'preact/hooks';

import { pickupApi } from '@/api/endpoints/pickup';
import type { OrderStatus, PickupOrder } from '@/api/types';
import { DateToolbar } from '@/components/common/DateToolbar';
import { PlusIcon } from '@/components/ui/icons/PlusIcon';
import { Notice } from '@/components/ui/Notice';
import { screenUrl } from '@/constants/screens';
import { OrderCard } from '@/features/pickup/components/OrderCard';
import { WindowFilter } from '@/features/pickup/components/WindowFilter';
import { PICKUP_TITLE } from '@/features/pickup/constants';
import type { LiveStatus } from '@/features/pickup/hooks/useLivePickupOrders';
import { useLivePickupOrders } from '@/features/pickup/hooks/useLivePickupOrders';
import { countPending, visibleOrders } from '@/features/pickup/utils/pickupOrders';
import type { PickupView } from '@/features/pickup/utils/pickupView';
import { readPickupView, storePickupView } from '@/features/pickup/utils/pickupView';
import { cn } from '@/utils/cn';
import { errorMessage } from '@/utils/errors';
import { plural } from '@/utils/plural';

const tomorrowHint = (count: number) =>
   `Dnes nic nečeká. Na zítřek ${plural(count, [
      'je 1 objednávka',
      `jsou ${count} objednávky`,
      `je ${count} objednávek`,
   ])}.`;

const LIVE_UPDATES_NOTICE: Record<Exclude<LiveStatus, 'live'>, string> = {
   reconnecting: 'Spojení se serverem vypadlo — nové a změněné objednávky se ukážou, až se obnoví.',
   off: 'Seznam se teď sám neobnovuje — nové a změněné objednávky se ukážou až po obnovení stránky.',
};

/**
 * A handled order moves to the end of the list and the next one takes its place under the
 * finger. Taps are ignored this long after the list re-sorts, so the second tap of a double
 * tap does not act on that next order.
 */
const RESORT_GUARD_MS = 600;

const VIEWS: ReadonlyArray<{ id: PickupView; label: string }> = [
   { id: 'list', label: 'Seznam' },
   { id: 'cards', label: 'Karty' },
];

export type PickupBoardProps = {
   date: string;
   onDateChange: (date: string) => void;
   initialOrders: PickupOrder[];
   pickupWindows: PickupWindow[];
   waitingTomorrow: number;
   onShowTomorrow: () => void;
};

export const PickupBoard = ({
   date,
   onDateChange,
   initialOrders,
   pickupWindows,
   waitingTomorrow,
   onShowTomorrow,
}: PickupBoardProps) => {
   const [query, setQuery] = useState('');
   // The pickup window whose orders are shown; null shows the whole day.
   const [windowId, setWindowId] = useState<string | null>(null);
   const [view, setView] = useState(readPickupView);
   const { orders, setOrders, liveStatus } = useLivePickupOrders(date, initialOrders);
   const [error, setError] = useState<string | null>(null);
   const [busyOrderIds, setBusyOrderIds] = useState<ReadonlySet<string>>(() => new Set());
   // The running timer of the re-sort guard; set while taps are ignored.
   const resortGuardRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
   const searchRef = useRef<HTMLInputElement>(null);

   // Typing straight away helps with a keyboard; on a touch screen it would pop up the
   // on-screen keyboard over half the list, so there the field waits for a tap.
   useEffect(() => {
      if (matchMedia('(pointer: fine)').matches) {
         searchRef.current?.focus();
      }
   }, []);

   /**
    * Sends one order's change and applies it to the list. The order's buttons are disabled
    * until the server answers, so the same change is not sent twice.
    */
   const runOrderAction = async (
      order: PickupOrder,
      send: () => Promise<unknown>,
      apply: (current: PickupOrder[]) => PickupOrder[],
   ) => {
      if (busyOrderIds.has(order.id) || resortGuardRef.current !== undefined) {
         return;
      }
      setError(null);
      setBusyOrderIds((current) => new Set(current).add(order.id));
      try {
         await send();
         clearTimeout(resortGuardRef.current);
         resortGuardRef.current = setTimeout(() => {
            resortGuardRef.current = undefined;
         }, RESORT_GUARD_MS);
         setOrders(apply);
      } catch (actionError) {
         setError(errorMessage(actionError));
      } finally {
         setBusyOrderIds((current) => {
            const next = new Set(current);
            next.delete(order.id);
            return next;
         });
      }
   };

   const handleStatusChange = (order: PickupOrder, status: OrderStatus) =>
      runOrderAction(
         order,
         () => pickupApi.setOrderStatus(order.id, status),
         (current) =>
            current.map((candidate) =>
               candidate.id === order.id ? { ...candidate, status } : candidate,
            ),
      );

   const handleDelete = (order: PickupOrder) =>
      runOrderAction(
         order,
         () => pickupApi.deleteOrder(order.id),
         (current) => current.filter((candidate) => candidate.id !== order.id),
      );

   const windowLabel = (id: string) =>
      pickupWindows.find((window) => window.id === id)?.label ?? id;
   const visible = visibleOrders(orders, windowId, query);
   const waiting = countPending(orders);

   const handleViewChange = (next: PickupView) => {
      setView(next);
      storePickupView(next);
   };

   return (
      <>
         <DateToolbar
            title={PICKUP_TITLE}
            date={date}
            onChange={onDateChange}
            pickerTool={
               <WindowFilter
                  className="date-picker__chip"
                  pickupWindows={pickupWindows}
                  orders={orders}
                  value={windowId}
                  onChange={setWindowId}
               />
            }
            action={
               <div class="choice-group view-switch" role="group" aria-label="Zobrazení">
                  {VIEWS.map(({ id, label }) => (
                     <button
                        key={id}
                        type="button"
                        class={cn('chip', view === id && 'chip--active')}
                        aria-pressed={view === id}
                        onClick={() => handleViewChange(id)}
                     >
                        {label}
                     </button>
                  ))}
               </div>
            }
         >
            <div class="pickup-head">
               <div class="summary">
                  <span>
                     <b class="summary__value">{waiting}</b> čeká na vyzvednutí
                  </span>
                  <span>
                     <b class="summary__value">
                        {orders.filter((order) => order.status === 'picked_up').length}
                     </b>{' '}
                     vydáno
                  </span>
               </div>
               <input
                  ref={searchRef}
                  class="search"
                  type="search"
                  value={query}
                  placeholder="Hledat jméno, telefon, číslo nebo částku…"
                  aria-label="Hledat jméno, telefon, číslo nebo částku…"
                  onInput={(event) => setQuery(event.currentTarget.value)}
               />
            </div>
         </DateToolbar>
         {waiting === 0 && waitingTomorrow > 0 && (
            <Notice kind="warn">
               {tomorrowHint(waitingTomorrow)}
               <button type="button" class="btn btn--secondary" onClick={onShowTomorrow}>
                  Zobrazit zítřek →
               </button>
            </Notice>
         )}
         {liveStatus !== 'live' && <Notice kind="warn">{LIVE_UPDATES_NOTICE[liveStatus]}</Notice>}
         {error && <Notice kind="error">{error}</Notice>}
         <div class={cn('orders', `orders--${view}`)}>
            {visible.length > 0 ? (
               visible.map((order) => (
                  <OrderCard
                     key={order.id}
                     order={order}
                     windowLabel={windowLabel(order.pickupWindow)}
                     view={view}
                     isBusy={busyOrderIds.has(order.id)}
                     onStatusChange={(status) => handleStatusChange(order, status)}
                     onDelete={() => handleDelete(order)}
                  />
               ))
            ) : (
               <p class="orders__empty muted">Žádné objednávky.</p>
            )}
         </div>
         <a class="fab" href={screenUrl('new-order')}>
            <PlusIcon />
            Nová objednávka
         </a>
      </>
   );
};

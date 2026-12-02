import { useEffect, useState } from 'preact/hooks';

import { pickupApi } from '@/api/endpoints/pickup';
import { pb } from '@/api/pocketbase';
import type { PickupOrder } from '@/api/types';

/** Several orders often change at once (a batch handed out); one refetch covers them all. */
const REFETCH_DELAY_MS = 300;

/**
 * The SDK reconnects a dropped connection on its own, usually within seconds, so only a
 * connection that stays down is reported.
 */
const RECONNECT_GRACE_MS = 5000;

/**
 * `reconnecting`: the connection dropped and the SDK keeps retrying. `off`: the first connection
 * failed, which the SDK does not retry.
 */
export type LiveStatus = 'live' | 'reconnecting' | 'off';

/**
 * Any change of an order refetches the list for the shown day; a tab in the background catches
 * up once it is visible again. The server does not replay what it sent while the realtime
 * connection was down, so the list is also refetched when the connection comes back. Each
 * refetch aborts the previous one, so a slow older response can't overwrite a newer list.
 */
export const useLivePickupOrders = (date: string, initialOrders: PickupOrder[]) => {
   const [orders, setOrders] = useState(initialOrders);
   const [liveStatus, setLiveStatus] = useState<LiveStatus>('live');

   useEffect(() => {
      let isActive = true;
      let refetchTimer: ReturnType<typeof setTimeout> | undefined;
      let graceTimer: ReturnType<typeof setTimeout> | undefined;
      let controller: AbortController | undefined;
      let hasDroppedConnection = false;

      const refetch = () => {
         clearTimeout(refetchTimer);
         refetchTimer = setTimeout(async () => {
            controller?.abort();
            const current = new AbortController();
            controller = current;
            try {
               const fresh = await pickupApi.getPickup(date, current.signal);
               if (!current.signal.aborted) {
                  setOrders(fresh.orders);
               }
            } catch {
               // Aborted by a newer refetch, or a transient network issue that the next change,
               // the reconnect or the return to the tab retries.
            }
         }, REFETCH_DELAY_MS);
      };

      const refetchIfVisible = () => {
         if (isActive && !document.hidden) {
            refetch();
         }
      };
      // The SDK calls this with no subscriptions left when the hook itself unsubscribed.
      const handleDisconnect = (activeSubscriptions: string[]) => {
         if (!isActive || activeSubscriptions.length === 0) {
            return;
         }
         hasDroppedConnection = true;
         clearTimeout(graceTimer);
         graceTimer = setTimeout(() => setLiveStatus('reconnecting'), RECONNECT_GRACE_MS);
      };
      // Fires on every (re)connect; only a reconnect may have missed changes.
      const handleConnect = () => {
         if (!isActive) {
            return;
         }
         clearTimeout(graceTimer);
         setLiveStatus('live');
         if (hasDroppedConnection) {
            hasDroppedConnection = false;
            refetchIfVisible();
         }
      };

      const subscriptions = [
         pb.collection('orders').subscribe('*', refetchIfVisible),
         pb.realtime.subscribe('PB_CONNECT', handleConnect),
      ].map((subscription) =>
         subscription.catch(() => {
            if (isActive) {
               setLiveStatus('off');
            }
            return undefined;
         }),
      );
      pb.realtime.onDisconnect = handleDisconnect;
      document.addEventListener('visibilitychange', refetchIfVisible);

      return () => {
         isActive = false;
         clearTimeout(refetchTimer);
         clearTimeout(graceTimer);
         controller?.abort();
         document.removeEventListener('visibilitychange', refetchIfVisible);
         if (pb.realtime.onDisconnect === handleDisconnect) {
            pb.realtime.onDisconnect = undefined;
         }
         for (const subscription of subscriptions) {
            void subscription.then((unsubscribe) => unsubscribe?.()).catch(() => undefined);
         }
      };
   }, [date]);

   return { orders, setOrders, liveStatus };
};

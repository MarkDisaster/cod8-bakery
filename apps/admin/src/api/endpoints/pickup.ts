import { bakery, request } from '@/api/apiClient';
import { pb } from '@/api/pocketbase';
import type { OrderStatus, PickupList } from '@/api/types';

export const pickupApi = {
   getPickup: (date: string, signal?: AbortSignal) =>
      bakery<PickupList>('/staff/pickup', { query: { date }, signal }),
   /**
    * Reinstating a cancelled order takes pieces from the day's plan again, so a 400 carries the
    * reason, e.g. sold out.
    */
   setOrderStatus: (orderId: string, status: OrderStatus) =>
      bakery<{ id: string; status: OrderStatus }>(
         `/staff/orders/${encodeURIComponent(orderId)}/status`,
         { method: 'POST', body: { status } },
      ),
   /** Only a cancelled order can be deleted (orders.deleteRule). */
   deleteOrder: (orderId: string) =>
      request((options) => pb.collection('orders').delete(orderId, options)),
};

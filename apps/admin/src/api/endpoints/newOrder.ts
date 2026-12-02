import type { Availability, PlacedOrder } from '@lembas/shared/api/types';

import { bakery } from '@/api/apiClient';
import type { NewOrder } from '@/api/types';

export const newOrderApi = {
   getAvailability: (date: string) => bakery<Availability>('/availability', { query: { date } }),
   placeOrder: (order: NewOrder) => bakery<PlacedOrder>('/orders', { method: 'POST', body: order }),
};

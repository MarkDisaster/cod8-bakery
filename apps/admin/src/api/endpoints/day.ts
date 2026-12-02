import { bakery } from '@/api/apiClient';
import type { DayInput, DefaultDay, QuotaValues, StaffDay } from '@/api/types';

const DEFAULT_DAY = '/staff/default-day';

export const dayApi = {
   getDay: (date: string) => bakery<StaffDay>('/staff/day', { query: { date } }),
   saveDay: (payload: DayInput) => bakery<StaffDay>('/staff/day', { method: 'PUT', body: payload }),
   getDefaultDay: () => bakery<DefaultDay>(DEFAULT_DAY),
   saveDefaultDay: (quotas: QuotaValues[]) =>
      bakery(DEFAULT_DAY, { method: 'PUT', body: { quotas } }),
};

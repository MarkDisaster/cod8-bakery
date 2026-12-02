import { bakery } from '@/api/apiClient';
import type { ProductionSheet } from '@/api/types';

export const productionApi = {
   getProduction: (date: string) =>
      bakery<ProductionSheet>('/staff/production', { query: { date } }),
};

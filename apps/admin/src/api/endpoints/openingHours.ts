import type { OpeningHours } from '@lembas/shared/api/types';

import { bakery } from '@/api/apiClient';

export const openingHoursApi = {
   getOpeningHours: () => bakery<OpeningHours>('/staff/opening-hours'),
   saveOpeningHours: (openingHours: OpeningHours) =>
      bakery<OpeningHours>('/staff/opening-hours', { method: 'PUT', body: openingHours }),
};

import type { Availability } from '@lembas/shared/api/types';
import { pragueIsoDate } from '@lembas/shared/utils/format';

import type { SaleDay } from '@/api/types';

/** The server lists only days the bakery bakes, so one without orders must not read as closed. */
export const closedDayStatus = (day: Pick<SaleDay, 'closedReason'>) =>
   day.closedReason === 'no_preorders' ? 'zatím jen v prodejně' : 'už jen v prodejně';

export const dayHint = (availability: Availability | null, today = pragueIsoDate()) => {
   if (availability && !availability.isOpen) {
      if (availability.closedReason === 'after_hours') {
         return 'Dnes už máme zavřeno — vyberte jiný den.';
      }
      if (availability.closedReason === 'closed') {
         return 'Tento den nepečeme — vyberte jiný den.';
      }
      const day = availability.date === today ? 'dnešek' : 'tento den';
      if (availability.closedReason === 'no_preorders') {
         return `Na ${day} se pečivo zatím zamluvit nedá — koupíte ho v prodejně.`;
      }
      return `Na ${day} už se zamluvit nedá — pečivo koupíte v prodejně do vyprodání. Zašedlé se ten den nepeče.`;
   }
   return 'Zamluvit předem jde pečivo s tlačítkem +. Ostatní je jen na pultě. Platíte až při vyzvednutí.';
};

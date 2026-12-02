import type { Availability, ClosedReason } from '@lembas/shared/api/types';
import { describe, expect, it } from 'vitest';

import { closedDayStatus, dayHint } from '@/features/day-picker/utils/dayStatus';

const TODAY = '2026-12-01';

const closedAvailability = (closedReason: ClosedReason, date = TODAY): Availability => ({
   date,
   isOpen: false,
   closedReason,
   reason: '',
   hours: { closed: false, opens: '07:00', closes: '13:00' },
   pickupWindows: [],
   products: [],
   counterOnly: [],
});

describe('closedDayStatus', () => {
   it('points to the counter on a day with nothing to pre-order', () => {
      expect(closedDayStatus({ closedReason: 'no_preorders' })).toBe('zatím jen v prodejně');
   });

   it('points to the counter once only pre-ordering is over', () => {
      expect(closedDayStatus({ closedReason: 'past_deadline' })).toBe('už jen v prodejně');
   });
});

describe('dayHint', () => {
   it('asks to pick another day after closing time', () => {
      expect(dayHint(closedAvailability('after_hours'), TODAY)).toBe(
         'Dnes už máme zavřeno — vyberte jiný den.',
      );
   });

   it('says a day the bakery does not bake is closed', () => {
      expect(dayHint(closedAvailability('closed', '2026-12-05'), TODAY)).toBe(
         'Tento den nepečeme — vyberte jiný den.',
      );
   });

   it('sends customers to the counter on a day with nothing to pre-order', () => {
      expect(dayHint(closedAvailability('no_preorders', '2026-12-03'), TODAY)).toBe(
         'Na tento den se pečivo zatím zamluvit nedá — koupíte ho v prodejně.',
      );
      expect(dayHint(closedAvailability('no_preorders'), TODAY)).toMatch(
         /^Na dnešek se pečivo zatím zamluvit nedá/,
      );
   });

   it('sends customers to the counter past the deadline', () => {
      expect(dayHint(closedAvailability('past_deadline'), TODAY)).toMatch(
         /^Na dnešek už se zamluvit nedá — pečivo koupíte v prodejně/,
      );
      expect(dayHint(closedAvailability('past_deadline', '2026-12-02'), TODAY)).toMatch(
         /^Na tento den už se zamluvit nedá/,
      );
   });

   it('explains pre-ordering for a day that takes orders', () => {
      expect(dayHint({ ...closedAvailability(''), isOpen: true }, TODAY)).toMatch(
         /^Zamluvit předem jde pečivo/,
      );
      expect(dayHint(null, TODAY)).toMatch(/^Zamluvit předem jde pečivo/);
   });
});

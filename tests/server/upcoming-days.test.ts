import { describe, expect, it } from 'vitest';

import {
   buildUpcomingDays,
   calendarDaysFrom,
   customerDayStatus,
} from '../../pocketbase/pb_hooks/lib/domain/upcoming-days.js';

// Tuesday 1 December 2026; Saturday 5 and Sunday 6 are weekend days. Prague is UTC+1 in winter.
const TODAY = '2026-12-01';
const MORNING = new Date('2026-12-01T08:00:00Z');
const EVENING = new Date('2026-12-01T13:00:00Z');

type ShopHours = { shopClosed: boolean; closesAt: Date | null };

/** Weekdays open until 13:00 Prague, weekends and the given extra dates closed. */
const shopHoursOn =
   (closedDates: string[] = []) =>
   (date: string): ShopHours => {
      const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
      return weekday === 0 || weekday === 6 || closedDates.includes(date)
         ? { shopClosed: true, closesAt: null }
         : { shopClosed: false, closesAt: new Date(`${date}T12:00:00Z`) };
   };

const build = (overrides: Partial<Parameters<typeof buildUpcomingDays>[0]> = {}) =>
   buildUpcomingDays({
      today: TODAY,
      now: MORNING,
      saleDays: [],
      offeredDates: new Set(),
      shopHoursOn: shopHoursOn(),
      ...overrides,
   });

describe('calendarDaysFrom', () => {
   it('lists consecutive dates across a month end', () => {
      expect(calendarDaysFrom('2026-12-30', 4)).toEqual([
         '2026-12-30',
         '2026-12-31',
         '2027-01-01',
         '2027-01-02',
      ]);
   });
});

describe('buildUpcomingDays', () => {
   it('offers the next three baking days, set up in Plán pečení or not', () => {
      const days = build({
         saleDays: [{ date: '2026-12-02', closed: false, orderDeadline: '2026-12-01T16:00:00Z' }],
         offeredDates: new Set(['2026-12-02']),
      });
      expect(days.map((day) => day.date)).toEqual([TODAY, '2026-12-02', '2026-12-03']);
      expect(days[1]).toEqual({
         date: '2026-12-02',
         isOpen: true,
         closedReason: '',
         orderDeadline: '2026-12-01T16:00:00Z',
      });
   });

   it('shows a day without anything to pre-order, but takes no orders for it', () => {
      expect(build()[0]).toMatchObject({ isOpen: false, closedReason: 'no_preorders' });
   });

   it('skips weekends, holidays and days closed in Plán pečení', () => {
      const days = build({
         today: '2026-12-03',
         saleDays: [{ date: '2026-12-04', closed: true, orderDeadline: '' }],
         shopHoursOn: shopHoursOn(['2026-12-07']),
      });
      expect(days.map((day) => day.date)).toEqual(['2026-12-03', '2026-12-08', '2026-12-09']);
   });

   it('leaves today out once the shop has closed', () => {
      const days = build({ now: EVENING });
      expect(days.map((day) => day.date)).toEqual(['2026-12-02', '2026-12-03', '2026-12-04']);
   });

   it('keeps today past the deadline, for the counter', () => {
      const days = build({
         saleDays: [{ date: TODAY, closed: false, orderDeadline: '2026-12-01T07:00:00Z' }],
         offeredDates: new Set([TODAY]),
      });
      expect(days[0]).toMatchObject({ date: TODAY, isOpen: false, closedReason: 'past_deadline' });
   });
});

describe('customerDayStatus', () => {
   const open = { shopClosed: false, closesAt: new Date('2026-12-01T12:00:00Z') };

   it('treats a date without a sale day as an ordinary day without pre-orders', () => {
      expect(customerDayStatus(null, false, MORNING, open)).toEqual({
         open: false,
         code: 'no_preorders',
         reason: 'Na tento den se pečivo zatím zamluvit nedá — koupíte ho v prodejně.',
      });
      expect(customerDayStatus(null, false, EVENING, open)).toMatchObject({ code: 'after_hours' });
      expect(
         customerDayStatus(null, false, MORNING, { shopClosed: true, closesAt: null }),
      ).toMatchObject({ code: 'closed' });
   });

   it('is open only with something to pre-order', () => {
      const day = { closed: false, orderDeadline: '' };
      expect(customerDayStatus(day, true, MORNING, open)).toEqual({ open: true });
      expect(customerDayStatus(day, false, MORNING, open)).toMatchObject({ code: 'no_preorders' });
   });
});

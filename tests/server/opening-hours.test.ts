import { describe, expect, it } from 'vitest';

import { getDayStatus } from '../../pocketbase/pb_hooks/lib/domain/capacity.js';
import {
   dayGroupOf,
   DEFAULT_OPENING_HOURS,
   hoursOn,
   isClockTime,
   toOpeningHours,
   validateOpeningHours,
} from '../../pocketbase/pb_hooks/lib/domain/opening-hours.js';
import {
   latestOrderDeadlineTime,
   pickupWindowsFor,
   windowsInUse,
} from '../../pocketbase/pb_hooks/lib/domain/pickup-windows.js';

const OPEN = { closed: false, opens: '07:00', closes: '13:00' };
const CLOSED = { closed: true, opens: '07:00', closes: '13:00' };

describe('opening hours', () => {
   it('accepts only HH:MM between 00:00 and 23:59', () => {
      for (const valid of ['00:00', '09:30', '13:00', '23:59']) {
         expect(isClockTime(valid), valid).toBe(true);
      }
      for (const invalid of ['24:00', '9:30', '12:60', '12:00:00', ' 12:00', '', null, 1300]) {
         expect(isClockTime(invalid), String(invalid)).toBe(false);
      }
   });

   it('opens Monday to Friday 7–13 and closes weekends and holidays by default', () => {
      expect(DEFAULT_OPENING_HOURS).toEqual({ weekdays: OPEN, weekendsAndHolidays: CLOSED });
   });

   it('puts Saturday, Sunday and public holidays in the weekend group', () => {
      expect(dayGroupOf('2026-11-30')).toBe('weekdays');
      expect(dayGroupOf('2026-12-04')).toBe('weekdays');
      expect(dayGroupOf('2026-12-05')).toBe('weekendsAndHolidays');
      expect(dayGroupOf('2026-12-06')).toBe('weekendsAndHolidays');
      // Velký pátek, Velikonoční pondělí and Štědrý den 2026 fall on working days.
      expect(dayGroupOf('2026-04-03')).toBe('weekendsAndHolidays');
      expect(dayGroupOf('2026-04-06')).toBe('weekendsAndHolidays');
      expect(dayGroupOf('2026-12-24')).toBe('weekendsAndHolidays');
      expect(hoursOn(DEFAULT_OPENING_HOURS, '2026-12-01')).toEqual(OPEN);
      expect(hoursOn(DEFAULT_OPENING_HOURS, '2026-12-24')).toEqual(CLOSED);
   });

   it('reports every invalid field under its path', () => {
      expect(
         validateOpeningHours({
            weekdays: { closed: false, opens: '7:00', closes: '24:00' },
            weekendsAndHolidays: { closed: false, opens: '13:00', closes: '13:00' },
         }),
      ).toEqual({
         ok: false,
         fieldErrors: {
            'weekdays.opens': 'Zadejte čas ve tvaru HH:MM, například 13:00.',
            'weekdays.closes': 'Zadejte čas ve tvaru HH:MM, například 13:00.',
            'weekendsAndHolidays.closes': 'Čas zavření musí být pozdější než čas otevření.',
         },
      });
   });

   it('requires both groups', () => {
      const result = validateOpeningHours({ weekdays: OPEN });
      expect(result.ok).toBe(false);
      expect(Object.keys(!result.ok ? result.fieldErrors : {})).toEqual([
         'weekendsAndHolidays.opens',
         'weekendsAndHolidays.closes',
      ]);
   });

   it('does not check the times of a closed group, keeping only valid ones', () => {
      const result = validateOpeningHours({
         weekdays: OPEN,
         weekendsAndHolidays: { closed: true, opens: '', closes: '12:00' },
      });
      expect(result.ok && result.value.weekendsAndHolidays).toEqual({
         closed: true,
         opens: '',
         closes: '12:00',
      });
   });

   it('falls back to the default when the stored value is unset, invalid or the old week', () => {
      expect(toOpeningHours('')).toEqual(DEFAULT_OPENING_HOURS);
      expect(toOpeningHours('{')).toEqual(DEFAULT_OPENING_HOURS);
      expect(toOpeningHours(JSON.stringify({ monday: OPEN, sunday: CLOSED }))).toEqual(
         DEFAULT_OPENING_HOURS,
      );
      const stored = {
         weekdays: { closed: false, opens: '06:00', closes: '12:30' },
         weekendsAndHolidays: OPEN,
      };
      expect(toOpeningHours(JSON.stringify(stored))).toEqual(stored);
   });

   it("caps the order deadline at the day's closing time when the shop closes early", () => {
      expect(latestOrderDeadlineTime(OPEN)).toBe('11:00');
      expect(latestOrderDeadlineTime({ ...OPEN, closes: '11:00' })).toBe('11:00');
      expect(latestOrderDeadlineTime({ ...OPEN, closes: '10:30' })).toBe('10:30');
      expect(latestOrderDeadlineTime({ closed: true, opens: '', closes: '' })).toBe('11:00');
   });
});

describe('pickup windows of a day', () => {
   const ids = (windows: ReadonlyArray<{ id: string }>) => windows.map((window) => window.id);

   it('offers the windows that overlap the opening hours', () => {
      expect(ids(pickupWindowsFor(OPEN))).toEqual(['07-09', '09-11', '11-13']);
      expect(ids(pickupWindowsFor({ ...OPEN, closes: '11:00' }))).toEqual(['07-09', '09-11']);
      expect(ids(pickupWindowsFor({ ...OPEN, opens: '09:00' }))).toEqual(['09-11', '11-13']);
      expect(ids(pickupWindowsFor({ ...OPEN, closes: '10:30' }))).toEqual(['07-09', '09-11']);
   });

   it('offers every window on a day set up by hand or with hours that miss them all', () => {
      expect(pickupWindowsFor({ closed: true, opens: '', closes: '' })).toHaveLength(3);
      expect(pickupWindowsFor({ closed: false, opens: '14:00', closes: '18:00' })).toHaveLength(3);
   });

   it('keeps showing staff a window an order already has', () => {
      const untilEleven = { ...OPEN, closes: '11:00' };
      expect(ids(windowsInUse(untilEleven, []))).toEqual(['07-09', '09-11']);
      expect(ids(windowsInUse(untilEleven, ['11-13']))).toEqual(['07-09', '09-11', '11-13']);
   });
});

describe('getDayStatus with opening hours', () => {
   const day = { closed: false, orderDeadline: '' };
   // 13:00 in Prague on 2026-12-01 (CET, UTC+1).
   const closesAt = new Date('2026-12-01T12:00:00Z');
   const beforeClosing = new Date('2026-12-01T11:59:00Z');

   it("is open for customers until the day's closing minute and closed from it", () => {
      expect(getDayStatus(day, beforeClosing, { isStaff: false, closesAt })).toEqual({
         open: true,
      });
      expect(getDayStatus(day, closesAt, { isStaff: false, closesAt })).toEqual({
         open: false,
         code: 'after_hours',
         reason: 'Na tento den už máme zavřeno.',
      });
   });

   it('reports after_hours rather than past_deadline once the shop has closed', () => {
      const withDeadline = { closed: false, orderDeadline: '2026-11-30T16:00:00.000Z' };
      expect(getDayStatus(withDeadline, beforeClosing, { isStaff: false, closesAt })).toMatchObject(
         { open: false, code: 'past_deadline' },
      );
      expect(getDayStatus(withDeadline, closesAt, { isStaff: false, closesAt })).toMatchObject({
         open: false,
         code: 'after_hours',
      });
   });

   it('lets staff record orders after closing time', () => {
      expect(getDayStatus(day, closesAt, { isStaff: true, closesAt }).open).toBe(true);
   });

   it('keeps a day the bakery does not bake closed, before and after hours', () => {
      const closedDay = { closed: true, orderDeadline: '' };
      expect(getDayStatus(closedDay, closesAt, { isStaff: false, closesAt })).toMatchObject({
         code: 'closed',
      });
   });

   it('closes a day closed by the opening hours for customers like a day closed in Plán pečení', () => {
      const options = { shopClosed: true, closesAt: null };
      expect(getDayStatus(day, beforeClosing, { isStaff: false, ...options })).toEqual({
         open: false,
         code: 'closed',
         reason: 'Tento den nepečeme.',
      });
      expect(getDayStatus(null, beforeClosing, { isStaff: false, ...options })).toMatchObject({
         code: 'closed',
      });
   });

   it('lets staff record orders on a day closed by the opening hours', () => {
      const options = { shopClosed: true, closesAt: null };
      expect(getDayStatus(day, beforeClosing, { isStaff: true, ...options }).open).toBe(true);
   });
});

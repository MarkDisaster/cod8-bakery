import { afterEach, describe, expect, it } from 'vitest';

import { defaultDeadline, formatDayFull, fromDateTimeLocal, toDateTimeLocal } from '@/utils/format';

/** 17:00 in Prague on a winter, a summer and the two DST-switch days of 2026. */
const WINTER_INSTANT = '2026-12-01T16:00:00.000Z';
const WINTER_LOCAL = '2026-12-01T17:00';
const SUMMER_INSTANT = '2026-07-01T15:00:00.000Z';
const SPRING_SWITCH_0330_CEST = '2026-03-29T01:30:00.000Z';
const SPRING_SWITCH_DAY_DEADLINE = '2026-03-29T15:00:00.000Z';
const AUTUMN_SWITCH_DAY_DEADLINE = '2026-10-25T16:00:00.000Z';
const SUMMER_LOCAL = '2026-07-01T17:00';

const DEVICE_TIME_ZONE = process.env.TZ;

afterEach(() => {
   if (DEVICE_TIME_ZONE === undefined) {
      delete process.env.TZ;
   } else {
      process.env.TZ = DEVICE_TIME_ZONE;
   }
});

describe('toDateTimeLocal', () => {
   it('shows the instant on the Prague wall clock in winter and in summer', () => {
      expect(toDateTimeLocal(WINTER_INSTANT)).toBe(WINTER_LOCAL);
      expect(toDateTimeLocal(SUMMER_INSTANT)).toBe(SUMMER_LOCAL);
   });

   it('returns an empty value for an invalid instant', () => {
      expect(toDateTimeLocal('')).toBe('');
      expect(toDateTimeLocal('not a date')).toBe('');
   });

   it('follows the spring DST switch (29 March 2026, 02:00 → 03:00)', () => {
      expect(toDateTimeLocal('2026-03-29T00:59:00.000Z')).toBe('2026-03-29T01:59');
      expect(toDateTimeLocal('2026-03-29T01:00:00.000Z')).toBe('2026-03-29T03:00');
   });
});

describe('fromDateTimeLocal', () => {
   it('reads the value as Prague time', () => {
      expect(fromDateTimeLocal(WINTER_LOCAL)).toBe(WINTER_INSTANT);
      expect(fromDateTimeLocal(SUMMER_LOCAL)).toBe(SUMMER_INSTANT);
   });

   it('picks the right offset on both sides of the spring DST switch', () => {
      expect(fromDateTimeLocal('2026-03-29T01:30')).toBe('2026-03-29T00:30:00.000Z');
      expect(fromDateTimeLocal('2026-03-29T03:30')).toBe(SPRING_SWITCH_0330_CEST);
      expect(fromDateTimeLocal('2026-03-29T17:00')).toBe(SPRING_SWITCH_DAY_DEADLINE);
   });

   it('picks the right offset on both sides of the autumn DST switch', () => {
      expect(fromDateTimeLocal('2026-10-25T01:30')).toBe('2026-10-24T23:30:00.000Z');
      expect(fromDateTimeLocal('2026-10-25T17:00')).toBe(AUTUMN_SWITCH_DAY_DEADLINE);
   });

   it('moves a time skipped by the spring switch to the hour after it', () => {
      expect(fromDateTimeLocal('2026-03-29T02:30')).toBe(SPRING_SWITCH_0330_CEST);
   });

   it('returns an empty value for an empty or malformed input', () => {
      expect(fromDateTimeLocal('')).toBe('');
      expect(fromDateTimeLocal('29. 3. 2026 17:00')).toBe('');
   });

   it('round-trips with toDateTimeLocal', () => {
      const local = '2026-10-25T17:00';
      expect(toDateTimeLocal(fromDateTimeLocal(local))).toBe(local);
   });
});

describe('defaultDeadline', () => {
   it('is the day before at 17:00 Prague time', () => {
      expect(defaultDeadline('2026-12-02')).toBe(WINTER_INSTANT);
      expect(defaultDeadline('2026-07-02')).toBe(SUMMER_INSTANT);
   });

   it('uses the offset of the deadline day across a DST switch', () => {
      expect(defaultDeadline('2026-03-30')).toBe(SPRING_SWITCH_DAY_DEADLINE);
      expect(defaultDeadline('2026-03-29')).toBe('2026-03-28T16:00:00.000Z');
      expect(defaultDeadline('2026-10-26')).toBe(AUTUMN_SWITCH_DAY_DEADLINE);
   });

   it('crosses a month boundary', () => {
      expect(defaultDeadline('2026-03-01')).toBe('2026-02-28T16:00:00.000Z');
   });
});

describe('formatDayFull', () => {
   // Intl separates the parts with no-break spaces in some ICU versions.
   const spaced = (text: string) => text.replace(/\s/g, ' ');

   it('names the weekday and the whole date, year included', () => {
      expect(spaced(formatDayFull('2026-12-02'))).toBe('středa 2. 12. 2026');
   });
});

describe('device time zone', () => {
   it('does not change the results', () => {
      process.env.TZ = 'America/New_York';
      expect(defaultDeadline('2026-03-30')).toBe(SPRING_SWITCH_DAY_DEADLINE);
      expect(fromDateTimeLocal(WINTER_LOCAL)).toBe(WINTER_INSTANT);
      expect(toDateTimeLocal(WINTER_INSTANT)).toBe(WINTER_LOCAL);
   });
});

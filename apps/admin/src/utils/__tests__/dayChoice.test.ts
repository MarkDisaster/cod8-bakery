import { describe, expect, it } from 'vitest';

import { resolveDay, toDayChoice } from '@/utils/dayChoice';

const MONDAY = '2026-11-30';
const TUESDAY = '2026-12-01';
const WEDNESDAY = '2026-12-02';

describe('day choice', () => {
   it('keeps showing today after midnight when today was picked', () => {
      const choice = toDayChoice(MONDAY, MONDAY);

      expect(resolveDay(choice, MONDAY)).toBe(MONDAY);
      expect(resolveDay(choice, TUESDAY)).toBe(TUESDAY);
   });

   it('keeps showing tomorrow after midnight when tomorrow was picked, across a month end', () => {
      const choice = toDayChoice(TUESDAY, MONDAY);

      expect(resolveDay(choice, MONDAY)).toBe(TUESDAY);
      expect(resolveDay(choice, TUESDAY)).toBe(WEDNESDAY);
   });

   it('stays on a date picked from the calendar', () => {
      const choice = toDayChoice(WEDNESDAY, MONDAY);

      expect(resolveDay(choice, MONDAY)).toBe(WEDNESDAY);
      expect(resolveDay(choice, TUESDAY)).toBe(WEDNESDAY);
      expect(resolveDay(toDayChoice('2026-11-29', MONDAY), TUESDAY)).toBe('2026-11-29');
   });

   it('rolls over a year end', () => {
      expect(resolveDay({ offsetDays: 1 }, '2026-12-31')).toBe('2027-01-01');
   });
});

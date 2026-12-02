import { describe, expect, it } from 'vitest';

import {
   czechHolidayOn,
   easterSunday,
} from '../../pocketbase/pb_hooks/lib/domain/czech-holidays.js';

describe('Czech public holidays', () => {
   it('computes Easter Sunday with the Anonymous Gregorian algorithm', () => {
      expect(easterSunday(2000)).toBe('2000-04-23');
      expect(easterSunday(2019)).toBe('2019-04-21');
      expect(easterSunday(2024)).toBe('2024-03-31');
      expect(easterSunday(2025)).toBe('2025-04-20');
      expect(easterSunday(2026)).toBe('2026-04-05');
      expect(easterSunday(2027)).toBe('2027-03-28');
      expect(easterSunday(2038)).toBe('2038-04-25');
   });

   it('names Velký pátek and Velikonoční pondělí from Easter', () => {
      expect(czechHolidayOn('2026-04-03')).toBe('Velký pátek');
      expect(czechHolidayOn('2026-04-06')).toBe('Velikonoční pondělí');
      expect(czechHolidayOn('2027-03-26')).toBe('Velký pátek');
      expect(czechHolidayOn('2027-03-29')).toBe('Velikonoční pondělí');
   });

   it('has Velký pátek only from 2016', () => {
      expect(czechHolidayOn('2016-03-25')).toBe('Velký pátek');
      expect(czechHolidayOn('2015-04-03')).toBe('');
      expect(czechHolidayOn('2015-04-06')).toBe('Velikonoční pondělí');
   });

   it('names every fixed holiday of zákon č. 245/2000 Sb.', () => {
      const fixed = [
         '01-01',
         '05-01',
         '05-08',
         '07-05',
         '07-06',
         '09-28',
         '10-28',
         '11-17',
         '12-24',
         '12-25',
         '12-26',
      ];
      for (const monthDay of fixed) {
         expect(czechHolidayOn(`2026-${monthDay}`), monthDay).not.toBe('');
      }
      expect(czechHolidayOn('2026-10-28')).toBe('Den vzniku samostatného československého státu');
      expect(fixed).toHaveLength(11);
   });

   it('is not a holiday on a normal working day', () => {
      expect(czechHolidayOn('2026-12-01')).toBe('');
      expect(czechHolidayOn('2026-04-02')).toBe('');
      expect(czechHolidayOn('2026-04-07')).toBe('');
   });
});

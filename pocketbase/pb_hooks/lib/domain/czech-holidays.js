// @ts-check
/**
 * Czech public holidays under zákon č. 245/2000 Sb. (§ 1 státní svátky, § 2 ostatní svátky).
 * Easter is computed with the Anonymous Gregorian algorithm. Calendar dates "YYYY-MM-DD" are
 * read in UTC so the time zone never shifts the day.
 */

const FIXED_HOLIDAYS = Object.freeze({
   '01-01': 'Den obnovy samostatného českého státu, Nový rok',
   '05-01': 'Svátek práce',
   '05-08': 'Den vítězství',
   '07-05': 'Den slovanských věrozvěstů Cyrila a Metoděje',
   '07-06': 'Den upálení mistra Jana Husa',
   '09-28': 'Den české státnosti',
   '10-28': 'Den vzniku samostatného československého státu',
   '11-17': 'Den boje za svobodu a demokracii a Mezinárodní den studentstva',
   '12-24': 'Štědrý den',
   '12-25': '1. svátek vánoční',
   '12-26': '2. svátek vánoční',
});

/** Velký pátek is a holiday from 2016 (zákon č. 359/2015 Sb.). */
const GOOD_FRIDAY_SINCE = 2016;

/** @param {number} time milliseconds since the epoch, at UTC midnight */
const toIsoDate = (time) => new Date(time).toISOString().slice(0, 10);

/** @param {number} year */
const easterSunday = (year) => {
   const a = year % 19;
   const b = Math.floor(year / 100);
   const c = year % 100;
   const d = Math.floor(b / 4);
   const e = b % 4;
   const f = Math.floor((b + 8) / 25);
   const g = Math.floor((b - f + 1) / 3);
   const h = (19 * a + b - d - g + 15) % 30;
   const i = Math.floor(c / 4);
   const k = c % 4;
   const l = (32 + 2 * e + 2 * i - h - k) % 7;
   const m = Math.floor((a + 11 * h + 22 * l) / 451);
   const month = Math.floor((h + l - 7 * m + 114) / 31);
   const day = ((h + l - 7 * m + 114) % 31) + 1;
   return toIsoDate(Date.UTC(year, month - 1, day));
};

/**
 * @param {string} isoDate "YYYY-MM-DD"
 * @param {number} days
 */
const addDays = (isoDate, days) =>
   toIsoDate(new Date(`${isoDate}T00:00:00Z`).getTime() + days * 24 * 60 * 60 * 1000);

/**
 * @param {string} isoDate "YYYY-MM-DD"
 * @returns {string} the holiday's name, '' when the date is not one
 */
const czechHolidayOn = (isoDate) => {
   const fixed = /** @type {Record<string, string>} */ (FIXED_HOLIDAYS)[isoDate.slice(5)];
   if (fixed) {
      return fixed;
   }
   const year = Number(isoDate.slice(0, 4));
   const easter = easterSunday(year);
   if (isoDate === addDays(easter, 1)) {
      return 'Velikonoční pondělí';
   }
   if (year >= GOOD_FRIDAY_SINCE && isoDate === addDays(easter, -2)) {
      return 'Velký pátek';
   }
   return '';
};

module.exports = { addDays, easterSunday, czechHolidayOn };

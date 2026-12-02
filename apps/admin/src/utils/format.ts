// Calendar days are Prague days.

import { PRAGUE_TIME_ZONE } from '@lembas/shared/utils/format';

const fullDayFormat = new Intl.DateTimeFormat('cs-CZ', {
   timeZone: 'UTC',
   weekday: 'long',
   day: 'numeric',
   month: 'numeric',
   year: 'numeric',
});
const shortDayFormat = new Intl.DateTimeFormat('cs-CZ', {
   timeZone: 'UTC',
   day: 'numeric',
   month: 'numeric',
});
const dateTimeFormat = new Intl.DateTimeFormat('cs-CZ', {
   timeZone: PRAGUE_TIME_ZONE,
   day: 'numeric',
   month: 'numeric',
   hour: '2-digit',
   minute: '2-digit',
});

/** "2026-12-02" → "středa 2. 12. 2026" */
export const formatDayFull = (isoDate: string) =>
   fullDayFormat.format(new Date(`${isoDate}T12:00:00Z`));

/** "2026-12-03" → "3. 12." */
export const formatDayShort = (isoDate: string) =>
   shortDayFormat.format(new Date(`${isoDate}T12:00:00Z`));

export const formatDateTime = (isoDateTime: string) => dateTimeFormat.format(new Date(isoDateTime));

const pragueWallClockFormat = new Intl.DateTimeFormat('en-CA', {
   timeZone: PRAGUE_TIME_ZONE,
   year: 'numeric',
   month: '2-digit',
   day: '2-digit',
   hour: '2-digit',
   minute: '2-digit',
   hourCycle: 'h23',
});

type WallClock = { year: number; month: number; day: number; hour: number; minute: number };

const toPragueWallClock = (instant: Date): WallClock => {
   const parts = Object.fromEntries(
      pragueWallClockFormat.formatToParts(instant).map(({ type, value }) => [type, Number(value)]),
   );
   return {
      year: parts.year,
      month: parts.month,
      day: parts.day,
      hour: parts.hour,
      minute: parts.minute,
   };
};

const wallClockAsUtc = ({ year, month, day, hour, minute }: WallClock) =>
   Date.UTC(year, month - 1, day, hour, minute);

/** How far Prague is ahead of UTC at `timestamp`, in ms (1 h in winter, 2 h in summer). */
const pragueOffsetAt = (timestamp: number) => {
   const instant = new Date(timestamp);
   instant.setUTCSeconds(0, 0);
   return wallClockAsUtc(toPragueWallClock(instant)) - instant.getTime();
};

/**
 * The instant a Prague wall clock shows `wallClock`. The offset is guessed from the wall clock
 * read as UTC and corrected once, which settles on the right side of a DST switch. A time
 * skipped by the spring switch maps to the hour after it.
 */
const fromPragueWallClock = (wallClock: WallClock) => {
   const guess = wallClockAsUtc(wallClock);
   const offset = pragueOffsetAt(guess - pragueOffsetAt(guess));
   return new Date(guess - offset);
};

const pad = (value: number) => String(value).padStart(2, '0');

/** Default order deadline: the day before at 17:00 Prague time — dough for rye bread proves overnight. */
export const defaultDeadline = (isoDate: string) => {
   const [year, month, day] = isoDate.split('-').map(Number);
   const dayBefore = new Date(Date.UTC(year, month - 1, day - 1));
   return fromPragueWallClock({
      year: dayBefore.getUTCFullYear(),
      month: dayBefore.getUTCMonth() + 1,
      day: dayBefore.getUTCDate(),
      hour: 17,
      minute: 0,
   }).toISOString();
};

/** ISO instant → value of <input type="datetime-local">, as Prague's wall clock shows it. */
export const toDateTimeLocal = (iso: string) => {
   const date = new Date(iso);
   if (Number.isNaN(date.getTime())) {
      return '';
   }
   const { year, month, day, hour, minute } = toPragueWallClock(date);
   return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}`;
};

const DATE_TIME_LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

/** Value of <input type="datetime-local"> read as Prague time → ISO instant ('' when empty or invalid). */
export const fromDateTimeLocal = (local: string) => {
   const match = DATE_TIME_LOCAL.exec(local);
   if (!match) {
      return '';
   }
   const [year, month, day, hour, minute] = match.slice(1).map(Number);
   return fromPragueWallClock({ year, month, day, hour, minute }).toISOString();
};

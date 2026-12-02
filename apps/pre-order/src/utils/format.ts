import { PRAGUE_TIME_ZONE, pragueIsoDate } from '@lembas/shared/utils/format';

const weekdayFormat = new Intl.DateTimeFormat('cs-CZ', { timeZone: 'UTC', weekday: 'long' });
const shortWeekdayFormat = new Intl.DateTimeFormat('cs-CZ', { timeZone: 'UTC', weekday: 'short' });
const timeFormat = new Intl.DateTimeFormat('cs-CZ', {
   timeZone: PRAGUE_TIME_ZONE,
   hour: 'numeric',
   minute: '2-digit',
});

type PickupDayLabel = {
   primary: string;
   secondary: string;
};

// Noon UTC is the same calendar day in every time zone the weekday formats could apply.
const asUtcNoon = (isoDate: string) => new Date(`${isoDate}T12:00:00Z`);

/** "2026-12-01" → "1. 12." */
const dayAndMonth = (isoDate: string) => {
   const [, month, day] = isoDate.split('-').map(Number);
   return `${day}. ${month}.`;
};

const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase('cs-CZ') + text.slice(1);

/** Label for a pickup day relative to today: "Zítra (út 1. 12.)", "Středa 2. 12.". */
export const formatPickupDay = (isoDate: string): PickupDayLabel => {
   const date = asUtcNoon(isoDate);
   const short = `${shortWeekdayFormat.format(date)} ${dayAndMonth(isoDate)}`;
   if (isoDate === pragueIsoDate()) {
      return { primary: 'Dnes', secondary: short };
   }
   if (isoDate === pragueIsoDate(new Date(), 1)) {
      return { primary: 'Zítra', secondary: short };
   }
   return {
      primary: `${capitalize(weekdayFormat.format(date))} ${dayAndMonth(isoDate)}`,
      secondary: '',
   };
};

export const formatPickupDayLabel = (isoDate: string) => {
   const { primary, secondary } = formatPickupDay(isoDate);
   return secondary ? `${primary} (${secondary})` : primary;
};

/** "dnes 17:00", "zítra 17:00", "pondělí 30. 11. 17:00". */
export const formatDeadline = (isoDateTime: string) => {
   const deadline = new Date(isoDateTime);
   if (Number.isNaN(deadline.getTime())) {
      return '';
   }
   const day = pragueIsoDate(deadline);
   const time = timeFormat.format(deadline);
   if (day === pragueIsoDate()) {
      return `dnes ${time}`;
   }
   if (day === pragueIsoDate(new Date(), 1)) {
      return `zítra ${time}`;
   }
   return `${weekdayFormat.format(asUtcNoon(day))} ${dayAndMonth(day)} ${time}`;
};

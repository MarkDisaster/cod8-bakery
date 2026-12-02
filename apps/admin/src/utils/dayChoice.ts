// Which day a screen shows. "Today" and "tomorrow" are remembered as such, not as dates, so a
// tablet left running overnight still shows today under "Dnes" the next morning.

export type DayChoice = { offsetDays: 0 | 1 } | { date: string };

const shiftDay = (isoDate: string, days: number) => {
   const date = new Date(`${isoDate}T12:00:00Z`);
   date.setUTCDate(date.getUTCDate() + days);
   return date.toISOString().slice(0, 10);
};

/** The choice behind a picked date: today or tomorrow follow the calendar, any other day is fixed. */
export const toDayChoice = (date: string, today: string): DayChoice => {
   if (date === today) {
      return { offsetDays: 0 };
   }
   return date === shiftDay(today, 1) ? { offsetDays: 1 } : { date };
};

/** The date ("YYYY-MM-DD") a choice stands for when the Prague calendar shows `today`. */
export const resolveDay = (choice: DayChoice, today: string) =>
   'date' in choice ? choice.date : shiftDay(today, choice.offsetDays);

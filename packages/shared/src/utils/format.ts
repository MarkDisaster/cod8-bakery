// Calendar days are Prague days, wherever the device thinks it is.
export const PRAGUE_TIME_ZONE = 'Europe/Prague';

const isoDateFormat = new Intl.DateTimeFormat('en-CA', {
   timeZone: PRAGUE_TIME_ZONE,
   year: 'numeric',
   month: '2-digit',
   day: '2-digit',
});
const priceFormat = new Intl.NumberFormat('cs-CZ', {
   style: 'currency',
   currency: 'CZK',
   maximumFractionDigits: 0,
});

/** Calendar date (YYYY-MM-DD) in Prague, optionally shifted by whole days. */
export const pragueIsoDate = (now = new Date(), offsetDays = 0) => {
   const today = isoDateFormat.format(now);
   if (offsetDays === 0) {
      return today;
   }
   const date = new Date(`${today}T12:00:00Z`);
   date.setUTCDate(date.getUTCDate() + offsetDays);
   return date.toISOString().slice(0, 10);
};

export const formatPrice = (amount: number) => priceFormat.format(amount);

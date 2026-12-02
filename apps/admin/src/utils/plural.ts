const pluralRules = new Intl.PluralRules('cs');

/** Picks the Czech form for a whole number: 1 objednávka, 2–4 objednávky, 5+ objednávek. */
export const plural = (
   count: number,
   [one, few, other]: [one: string, few: string, other: string],
) => {
   const category = pluralRules.select(count);
   if (category === 'one') {
      return one;
   }
   return category === 'few' ? few : other;
};

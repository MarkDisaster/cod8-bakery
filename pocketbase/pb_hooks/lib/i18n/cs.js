// @ts-check
/** Czech user-facing texts, kept in one place so that domain code stays language-neutral. */

const CS = {
   order: {
      invalidDate: 'Neplatné datum vyzvednutí.',
      invalidWindow: 'Vyberte čas vyzvednutí.',
      invalidName: 'Vyplňte jméno.',
      invalidPhone: 'Vyplňte platný telefon.',
      invalidEmail: 'Zadejte platný e-mail, nebo pole nechte prázdné.',
      invalidItem: 'Neplatná položka objednávky.',
      invalidQuantity: 'Neplatný počet kusů.',
      tooLarge: 'Tak velkou objednávku prosím domluvte s námi po telefonu.',
      empty: 'Objednávka je prázdná.',
      invalidClientKey: 'Objednávku se nepodařilo odeslat. Obnovte prosím stránku.',
      // Generic on purpose: must not tell a bot which check rejected it.
      rejected: 'Objednávku nelze přijmout. Pokud jde o omyl, zavolejte nám prosím.',
      keyReused: 'Objednávka se mezitím změnila. Odešlete ji prosím znovu.',
      tooManyForPhone:
         'Na tento den už máte několik objednávek. Další prosím domluvte po telefonu.',
   },

   day: {
      notOpen: 'Na tento den se zatím objednávat nedá.',
      noPreorders: 'Na tento den se pečivo zatím zamluvit nedá — koupíte ho v prodejně.',
      closed: 'Tento den nepečeme.',
      pastDeadline: 'Objednávky na tento den už jsou uzavřené.',
      afterHours: 'Na tento den už máme zavřeno.',
   },

   openingHours: {
      invalid: 'Otevírací dobu nelze uložit, opravte zvýrazněná pole.',
      invalidTime: 'Zadejte čas ve tvaru HH:MM, například 13:00.',
      closesBeforeOpens: 'Čas zavření musí být pozdější než čas otevření.',
   },

   capacity: {
      /** @param {string} name */
      notOffered: (name) => `${name}: na tento den se nedá objednat.`,
      /** @param {string} name */
      soldOut: (name) => `${name}: vyprodáno.`,
      /** @param {string} name @param {number} left */
      onlyLeft: (name, left) => `${name}: zbývá už jen ${left} ks.`,
   },

   staff: {
      invalidDate: 'Neplatné datum.',
      /** @param {string} time */
      deadlineTooLate: (time) => `Uzávěrka může být nejpozději v ${time} v den vyzvednutí.`,
      quotaBelowOrdered: 'Kusy na objednávky nelze snížit pod počet už objednaných.',
      contentMissing: 'Obsah webu nenalezen.',
      chooseCategory: 'Vyberte kategorii.',
      chooseWhere: 'Vyberte, kde se má položka zobrazit: Dnes pečeme, Stálá nabídka, nebo obojí.',
      noCategory: 'Nabídka na webu zatím nemá žádnou kategorii.',
      productNotFound: 'Produkt nenalezen.',
      orderNotFound: 'Objednávka nenalezena.',
      invalidOrderStatus: 'Neplatný stav objednávky.',
      cannotReinstate: 'Zrušenou objednávku nelze obnovit, pečivo už je zamluvené:',
      posSyncFailed: 'Načtení z pokladny selhalo.',
      posNotConfigured: 'Chybí nastavení pokladny KASAmax (API klíč nebo středisko).',
      /** @param {number} status */
      posHttpError: (status) => `Pokladna odpověděla chybou (HTTP ${status}).`,
      posUnexpectedResponse: 'Pokladna vrátila neočekávanou odpověď.',
      /** @param {number} count @param {number} previous */
      posExportTooSmall: (count, previous) =>
         `Pokladna poslala jen ${count} z ${previous} položek — vypadá to na chybu exportu, katalog zůstal beze změny.`,
   },
};

module.exports = { CS };

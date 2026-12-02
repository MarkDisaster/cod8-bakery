/// <reference path="../pb_data/types.d.ts" />
/**
 * The `obsah` collection the existing website reads: one record with `cenik` (the permanent
 * price list) and `tabule` (the "Dnes pečeme" board), reproduced as-is for a fresh database.
 *
 * On the bakery's real database the collection already exists and the migration does nothing.
 * For the same reason it is never undone: down() cannot tell a collection it created from the
 * site's real content.
 */

const STAFF_ONLY = "@request.auth.collectionName = 'users'";

const BOARD = {
   datum: '',
   poznamka: 'Pečivo nezamlouváme — nezlobte se ♥',
   polozky: [
      { nazev: 'Žitný chléb', popis: '600 g · ze žitného kvasu', cena: 70 },
      { nazev: 'Rohlík', popis: '60 g', cena: 6 },
      { nazev: 'Babiččin štrúdl', popis: '300 g · podle rodinného receptu', cena: 50 },
   ],
};

const MENU = [
   {
      nazev: 'Chléb',
      ikona: 'lino-loaf',
      polozky: [
         {
            nazev: 'Žitný chléb',
            stitek: 'kvas',
            popis: '600 g · ze žitného kvasu',
            cena: 70,
            tabule: true,
         },
         { nazev: 'Škvarkový chléb', popis: '600 g', cena: 100 },
         { nazev: 'Kořenový chléb', popis: '350 g', cena: 45 },
      ],
   },
   {
      nazev: 'Běžné pečivo',
      ikona: 'lino-pretzel',
      polozky: [
         { nazev: 'Rohlík', popis: '60 g', cena: 6, tabule: true },
         { nazev: 'Makovka', popis: '70 g', cena: 15 },
         { nazev: 'Dalamánek žitný', popis: '100 g', cena: 15 },
         { nazev: 'Ci-bulka', cena: 15 },
         { nazev: 'Vícezrnná bageta', cena: 25 },
         { nazev: 'Slaninový rohlík', popis: '90 g', cena: 35 },
      ],
   },
   {
      nazev: 'Koláče',
      ikona: 'lino-oven',
      polozky: [
         { nazev: 'Koláček', popis: '90 g', cena: 30 },
         { nazev: 'Moravský koláč', popis: '100 g', cena: 40 },
         { nazev: 'Borůvkový koláč', popis: '100 g', cena: 45 },
         { nazev: 'Sedlácký koláč', cena: 45 },
      ],
   },
   {
      nazev: 'Sladké pečivo',
      ikona: 'lino-wheat',
      polozky: [
         { nazev: 'Ořechový loupák', cena: 30 },
         { nazev: 'Skořicový šnek', popis: '120 g', cena: 30 },
         { nazev: 'Honzovy buchty', cena: 35 },
         { nazev: 'Brownies / bublanina', cena: 40 },
         { nazev: 'Croissant čoko', cena: 50 },
         {
            nazev: 'Babiččin štrúdl',
            popis: '300 g · podle rodinného receptu',
            cena: 50,
            tabule: true,
         },
         { nazev: 'Makový závin', popis: '300 g', cena: 50 },
      ],
   },
];

migrate(
   (app) => {
      try {
         app.findCollectionByNameOrId('obsah');
         return; // the existing site's collection; leave it as it is
      } catch {
         // not there yet: a fresh development database
      }

      const content = new Collection({
         type: 'base',
         name: 'obsah',
         listRule: '',
         viewRule: '',
         createRule: null,
         updateRule: STAFF_ONLY,
         deleteRule: null,
         fields: [
            { name: 'tabule', type: 'json', maxSize: 200_000 },
            { name: 'cenik', type: 'json', maxSize: 200_000 },
            { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
         ],
      });
      app.save(content);

      const record = new Record(content);
      record.set('tabule', BOARD);
      record.set('cenik', MENU);
      app.save(record);
   },
   () => {
      // Intentionally empty, see the header.
   },
);

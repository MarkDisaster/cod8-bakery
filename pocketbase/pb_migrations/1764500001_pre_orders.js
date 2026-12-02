/// <reference path="../pb_data/types.d.ts" />
/**
 * The pre-order extension:
 *
 *    products     catalogue linked to the POS (KASAmax) and to the website price list
 *    sale_days    days open for pre-orders, with the order deadline
 *    quotas       per day and product: how many pieces can be pre-ordered + extra for the counter
 *    orders       customer orders (web form or phone), idempotent by `client_key`
 *    order_items  lines of an order
 *    settings     server-side configuration (POS credentials) — superuser only
 *
 * Orders are created and change status only through the custom routes, which check capacity
 * in a transaction; the collection API therefore neither creates nor updates them.
 *
 * Staff are the records of the existing `users` auth collection. Its default `createRule` ("")
 * lets anyone sign up — and so become staff — so account creation is restricted to superusers.
 *
 * Optional environment variables seed a staff account and the POS connection:
 * STAFF_EMAIL, STAFF_PASSWORD, POS_API_KEY, POS_UNIT_ID.
 */

const STAFF_ONLY = "@request.auth.collectionName = 'users'";

/** Guests only: staff entering phone orders are signed in and not affected. */
const ORDER_RATE_LIMIT = {
   label: 'POST /api/bakery/orders',
   audience: '@guest',
   duration: 60,
   maxRequests: 5,
};

/** The board told customers pre-orders weren't possible; with this extension they are. */
const BOARD_NOTE_BEFORE = 'Pečivo nezamlouváme — nezlobte se ♥';
const BOARD_NOTE_AFTER = 'Pečivo si můžete zamluvit předem — v Nabídce níže ♥';

/**
 * Only while the note still has the expected text, so one the shop has since rewritten is
 * left alone.
 *
 * @param {core.App} app
 * @param {string} from
 * @param {string} to
 */
const replaceBoardNote = (app, from, to) => {
   for (const record of app.findAllRecords('obsah')) {
      const board = JSON.parse(record.getString('tabule') || '{}');
      if (board.poznamka === from) {
         record.set('tabule', { ...board, poznamka: to });
         app.save(record);
      }
   }
};

/**
 * [POS item code, web name, category]. The code is the KASAmax `internalIdentifier` as entered
 * in the shop's POS; the web name is the item name in the `obsah` price list.
 */
const PRODUCT_LINKS = [
   ['chleb-zitny-kvas', 'Žitný chléb', 'Chléb'],
   ['chleb-skvarkovy', 'Škvarkový chléb', 'Chléb'],
   ['chleb-korenovy', 'Kořenový chléb', 'Chléb'],
   ['rohlik', 'Rohlík', 'Běžné pečivo'],
   ['makovka', 'Makovka', 'Běžné pečivo'],
   ['dalamanek-zitny', 'Dalamánek žitný', 'Běžné pečivo'],
   ['ci-bulka', 'Ci-bulka', 'Běžné pečivo'],
   ['bageta-vicezrnna', 'Vícezrnná bageta', 'Běžné pečivo'],
   ['rohlik-slaninovy', 'Slaninový rohlík', 'Běžné pečivo'],
   ['kolacek', 'Koláček', 'Koláče'],
   ['kolac-moravsky', 'Moravský koláč', 'Koláče'],
   ['kolac-boruvkovy', 'Borůvkový koláč', 'Koláče'],
   ['kolac-sedlacky', 'Sedlácký koláč', 'Koláče'],
   ['loupak-orechovy', 'Ořechový loupák', 'Sladké pečivo'],
   ['snek-skoricovy', 'Skořicový šnek', 'Sladké pečivo'],
   ['buchty-honzovy', 'Honzovy buchty', 'Sladké pečivo'],
   ['brownies-bublanina', 'Brownies / bublanina', 'Sladké pečivo'],
   ['croissant-coko', 'Croissant čoko', 'Sladké pečivo'],
   ['strudl-babiccin', 'Babiččin štrúdl', 'Sladké pečivo'],
   ['zavin-makovy', 'Makový závin', 'Sladké pečivo'],
];

migrate(
   (app) => {
      const products = new Collection({
         type: 'base',
         name: 'products',
         listRule: STAFF_ONLY,
         viewRule: STAFF_ONLY,
         createRule: null,
         updateRule: STAFF_ONLY,
         deleteRule: null,
         fields: [
            { name: 'name', type: 'text', required: true, max: 120 },
            { name: 'web_name', type: 'text', max: 120 },
            { name: 'category', type: 'text', max: 60 },
            { name: 'price', type: 'number', min: 0 },
            { name: 'vat_rate', type: 'number', min: 0 },
            { name: 'sort_order', type: 'number', onlyInt: true },
            { name: 'is_active', type: 'bool' },
            { name: 'pos_id', type: 'text', max: 60 },
            { name: 'pos_code', type: 'text', max: 60 },
            { name: 'pos_category', type: 'text', max: 120 },
            { name: 'in_pos', type: 'bool' },
            { name: 'web_decided', type: 'bool' },
         ],
         indexes: [
            "CREATE UNIQUE INDEX idx_products_pos_id ON products (pos_id) WHERE pos_id != ''",
            "CREATE UNIQUE INDEX idx_products_pos_code ON products (pos_code) WHERE pos_code != ''",
         ],
      });
      app.save(products);

      const saleDays = new Collection({
         type: 'base',
         name: 'sale_days',
         listRule: STAFF_ONLY,
         viewRule: STAFF_ONLY,
         createRule: null,
         updateRule: null,
         deleteRule: null,
         fields: [
            { name: 'date', type: 'text', required: true, pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
            { name: 'is_closed', type: 'bool' },
            { name: 'order_deadline', type: 'date' },
            { name: 'note', type: 'text', max: 300 },
         ],
         indexes: ['CREATE UNIQUE INDEX idx_sale_days_date ON sale_days (date)'],
      });
      app.save(saleDays);

      const quotas = new Collection({
         type: 'base',
         name: 'quotas',
         listRule: STAFF_ONLY,
         viewRule: STAFF_ONLY,
         createRule: null,
         updateRule: null,
         deleteRule: null,
         fields: [
            {
               name: 'sale_day',
               type: 'relation',
               required: true,
               collectionId: saleDays.id,
               maxSelect: 1,
               cascadeDelete: true,
            },
            {
               name: 'product',
               type: 'relation',
               required: true,
               collectionId: products.id,
               maxSelect: 1,
               cascadeDelete: true,
            },
            { name: 'preorder_limit', type: 'number', onlyInt: true, min: 0 },
            { name: 'counter_extra', type: 'number', onlyInt: true, min: 0 },
         ],
         indexes: ['CREATE UNIQUE INDEX idx_quotas_day_product ON quotas (sale_day, product)'],
      });
      app.save(quotas);

      const orders = new Collection({
         type: 'base',
         name: 'orders',
         listRule: STAFF_ONLY,
         viewRule: STAFF_ONLY,
         createRule: null,
         updateRule: null,
         // Only a cancelled order can be deleted, e.g. when a customer asks for their data
         // to be erased; an active one would silently free capacity.
         deleteRule: `${STAFF_ONLY} && status = 'cancelled'`,
         fields: [
            {
               name: 'sale_day',
               type: 'relation',
               required: true,
               collectionId: saleDays.id,
               maxSelect: 1,
            },
            { name: 'number', type: 'text', required: true, max: 20 },
            { name: 'customer_name', type: 'text', required: true, max: 100 },
            { name: 'phone', type: 'text', required: true, max: 20 },
            // Optional, only for the order confirmation e-mail; deleted with the order.
            { name: 'email', type: 'email' },
            { name: 'note', type: 'text', max: 500 },
            {
               name: 'pickup_window',
               type: 'select',
               required: true,
               maxSelect: 1,
               values: ['07-09', '09-11', '11-13'],
            },
            {
               name: 'status',
               type: 'select',
               required: true,
               maxSelect: 1,
               values: ['pending', 'picked_up', 'cancelled'],
            },
            {
               name: 'source',
               type: 'select',
               required: true,
               maxSelect: 1,
               values: ['web', 'phone'],
            },
            { name: 'client_key', type: 'text', max: 64 },
            { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
            { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
         ],
         indexes: [
            'CREATE UNIQUE INDEX idx_orders_number ON orders (sale_day, number)',
            "CREATE UNIQUE INDEX idx_orders_client_key ON orders (client_key) WHERE client_key != ''",
            'CREATE INDEX idx_orders_day_phone ON orders (sale_day, phone)',
         ],
      });
      app.save(orders);

      const orderItems = new Collection({
         type: 'base',
         name: 'order_items',
         listRule: STAFF_ONLY,
         viewRule: STAFF_ONLY,
         createRule: null,
         updateRule: null,
         deleteRule: null,
         fields: [
            {
               name: 'order',
               type: 'relation',
               required: true,
               collectionId: orders.id,
               maxSelect: 1,
               cascadeDelete: true,
            },
            {
               name: 'product',
               type: 'relation',
               required: true,
               collectionId: products.id,
               maxSelect: 1,
            },
            { name: 'quantity', type: 'number', required: true, onlyInt: true, min: 1 },
            // The price a piece was ordered for, whatever the POS changes later.
            { name: 'unit_price', type: 'number', min: 0 },
         ],
         indexes: ['CREATE INDEX idx_order_items_order ON order_items (`order`)'],
      });
      app.save(orderItems);

      const settings = new Collection({
         type: 'base',
         name: 'settings',
         listRule: null,
         viewRule: null,
         createRule: null,
         updateRule: null,
         deleteRule: null,
         fields: [
            { name: 'key', type: 'text', required: true, max: 100 },
            { name: 'value', type: 'text', max: 4000 },
            { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
         ],
         indexes: ['CREATE UNIQUE INDEX idx_settings_key ON settings (`key`)'],
      });
      app.save(settings);

      PRODUCT_LINKS.forEach(([posCode, webName, category], index) => {
         const product = new Record(products);
         product.set('name', webName);
         product.set('web_name', webName);
         product.set('category', category);
         product.set('sort_order', index + 1);
         product.set('pos_code', posCode);
         product.set('web_decided', true);
         product.set('is_active', false); // activated by the first POS sync
         app.save(product);
      });

      for (const [key, envName] of [
         ['pos_api_key', 'POS_API_KEY'],
         ['pos_unit_id', 'POS_UNIT_ID'],
      ]) {
         const value = $os.getenv(envName);
         if (value) {
            const setting = new Record(settings);
            setting.set('key', key);
            setting.set('value', value);
            app.save(setting);
         }
      }

      const users = app.findCollectionByNameOrId('users');
      users.createRule = null;
      app.save(users);

      // PocketBase ships default limits (sign-in, create, batch, /api/), but disabled.
      const appSettings = app.settings();
      appSettings.rateLimits.enabled = true;
      appSettings.rateLimits.rules = [ORDER_RATE_LIMIT, ...appSettings.rateLimits.rules];
      app.save(appSettings);

      const staffEmail = $os.getenv('STAFF_EMAIL');
      const staffPassword = $os.getenv('STAFF_PASSWORD');
      if (staffEmail && staffPassword) {
         const staff = new Record(app.findCollectionByNameOrId('users'));
         staff.set('email', staffEmail);
         staff.set('name', 'Personál pekárny');
         staff.set('verified', true);
         staff.setPassword(staffPassword);
         app.save(staff);
      }

      replaceBoardNote(app, BOARD_NOTE_BEFORE, BOARD_NOTE_AFTER);
   },
   (app) => {
      replaceBoardNote(app, BOARD_NOTE_AFTER, BOARD_NOTE_BEFORE);

      const staffEmail = $os.getenv('STAFF_EMAIL');
      if (staffEmail) {
         try {
            app.delete(app.findAuthRecordByEmail('users', staffEmail));
         } catch {
            // The account was not seeded or has since been removed.
         }
      }
      const users = app.findCollectionByNameOrId('users');
      users.createRule = ''; // PocketBase's default for the `users` collection
      app.save(users);

      const appSettings = app.settings();
      appSettings.rateLimits.enabled = false;
      appSettings.rateLimits.rules = appSettings.rateLimits.rules.filter(
         (rule) => rule.label !== ORDER_RATE_LIMIT.label,
      );
      app.save(appSettings);

      for (const name of ['order_items', 'orders', 'quotas', 'sale_days', 'settings', 'products']) {
         app.delete(app.findCollectionByNameOrId(name));
      }
   },
);

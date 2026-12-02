/// <reference path="../pb_data/types.d.ts" />
/**
 * Point-of-sale (KASAmax) integration and the "new in the POS" workflow.
 *
 *    cron  pos-catalogue-sync                         every 15 minutes
 *    POST  /api/bakery/staff/pos/sync                 sync now
 *    GET   /api/bakery/staff/pos/status               last sync + products waiting for a decision
 *    POST  /api/bakery/staff/products/{id}/publish    show a new POS product on the website
 *          { category, onMenu, onBoard } → { webName, category, onMenu, onBoard }
 *    POST  /api/bakery/staff/products/{id}/dismiss    keep it off the website
 */

cronAdd('pos-catalogue-sync', '*/15 * * * *', () => {
   const { syncCatalogue } = require(`${__hooks}/lib/services/pos-sync.js`);
   try {
      $app.logger().info('POS catalogue sync', 'summary', syncCatalogue($app));
   } catch (error) {
      $app.logger().error('POS catalogue sync failed', 'error', String(error));
   }
});

routerAdd(
   'POST',
   '/api/bakery/staff/pos/sync',
   (e) => {
      const { syncCatalogue } = require(`${__hooks}/lib/services/pos-sync.js`);
      const { CS } = require(`${__hooks}/lib/i18n/cs.js`);
      try {
         return e.json(200, syncCatalogue(e.app));
      } catch (error) {
         throw new BadRequestError(`${CS.staff.posSyncFailed} ${error?.message ?? ''}`.trim());
      }
   },
   $apis.requireAuth('users'),
);

routerAdd(
   'GET',
   '/api/bakery/staff/pos/status',
   (e) => {
      const { SETTING_KEYS, getSetting } = require(`${__hooks}/lib/data/settings.js`);
      const { listProducts } = require(`${__hooks}/lib/data/catalog.js`);

      let lastSync = null;
      try {
         lastSync = JSON.parse(getSetting(e.app, SETTING_KEYS.POS_LAST_SYNC) || 'null');
      } catch {
         lastSync = null;
      }
      const products = listProducts(e.app);
      return e.json(200, {
         lastSync,
         awaitingDecision: products
            .filter((product) => product.inPos && !product.webDecided)
            .map((product) => ({
               productId: product.id,
               name: product.name,
               price: product.price,
               posCategory: product.posCategory,
            })),
         goneFromPos: products
            .filter((product) => product.webName && product.posId && !product.inPos)
            .map((product) => ({ productId: product.id, webName: product.webName })),
      });
   },
   $apis.requireAuth('users'),
);

routerAdd(
   'POST',
   '/api/bakery/staff/products/{id}/publish',
   (e) => {
      const { splitPosName } = require(`${__hooks}/lib/domain/menu.js`);
      const { resolvePublishChoice, uniqueWebName, addPublishedItem } = require(
         `${__hooks}/lib/domain/publish-product.js`,
      );
      const { findContentRecord, readContent } = require(`${__hooks}/lib/data/content.js`);
      const { CS } = require(`${__hooks}/lib/i18n/cs.js`);

      const body = e.requestInfo().body;
      let published = null;
      e.app.runInTransaction((tx) => {
         let product;
         try {
            product = tx.findRecordById('products', e.request.pathValue('id'));
         } catch {
            throw new NotFoundError(CS.staff.productNotFound);
         }
         const contentRecord = findContentRecord(tx);
         if (!contentRecord) {
            throw new BadRequestError(CS.staff.contentMissing);
         }
         const content = readContent(contentRecord);
         const resolved = resolvePublishChoice(
            body,
            content.menu.map((category) => category?.nazev),
            product.getString('pos_category'),
         );
         if (!resolved.ok) {
            throw new BadRequestError(CS.staff[resolved.error]);
         }
         const { choice } = resolved;

         const { name, description } = splitPosName(product.getString('name'));
         const webName = uniqueWebName(name, content.menu);

         // Saving the price list below fires content.pb.js, which recomputes orderability.
         // Its onRecordAfterUpdateSuccess runs only after the commit, so it sees this product's
         // web name whatever the order of the saves here.
         product.set('web_name', webName);
         product.set('category', choice.category);
         product.set('web_decided', true);
         tx.save(product);

         const next = addPublishedItem(
            content,
            {
               nazev: webName,
               ...(description ? { popis: description } : {}),
               cena: product.getFloat('price'),
            },
            choice,
         );
         contentRecord.set('cenik', next.menu);
         contentRecord.set('tabule', next.board);
         tx.save(contentRecord);
         published = { webName, ...choice };
      });
      return e.json(200, published);
   },
   $apis.requireAuth('users'),
);

routerAdd(
   'POST',
   '/api/bakery/staff/products/{id}/dismiss',
   (e) => {
      const { CS } = require(`${__hooks}/lib/i18n/cs.js`);
      let product;
      try {
         product = e.app.findRecordById('products', e.request.pathValue('id'));
      } catch {
         throw new NotFoundError(CS.staff.productNotFound);
      }
      product.set('web_decided', true);
      product.set('is_active', false);
      e.app.save(product);
      return e.noContent(204);
   },
   $apis.requireAuth('users'),
);

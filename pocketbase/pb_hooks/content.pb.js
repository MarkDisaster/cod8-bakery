/// <reference path="../pb_data/types.d.ts" />
/**
 * When the price list (`obsah.cenik`) is saved, a product hidden on the website stops being
 * orderable and a shown one becomes orderable again (as long as the POS still sells it).
 *
 * The POS owns the prices, so they are re-applied before the list is stored: the offer editor
 * saves the whole list as it loaded it and would otherwise overwrite a price a sync changed
 * in the meantime.
 */

onRecordUpdateRequest((e) => {
   const { readContent } = require(`${__hooks}/lib/data/content.js`);
   const { applyPosPrices } = require(`${__hooks}/lib/domain/menu.js`);
   const { posPricesByWebName } = require(`${__hooks}/lib/services/pos-sync.js`);

   const next = applyPosPrices(readContent(e.record), posPricesByWebName(e.app));
   if (next.changed > 0) {
      e.record.set('cenik', next.menu);
      e.record.set('tabule', next.board);
   }
   return e.next();
}, 'obsah');

onRecordAfterUpdateSuccess((e) => {
   const { readContent } = require(`${__hooks}/lib/data/content.js`);
   const { readMenuVisibility } = require(`${__hooks}/lib/domain/menu.js`);
   const { refreshOrderability } = require(`${__hooks}/lib/services/pos-sync.js`);

   refreshOrderability(e.app, readMenuVisibility(readContent(e.record).menu));
   e.next();
}, 'obsah');

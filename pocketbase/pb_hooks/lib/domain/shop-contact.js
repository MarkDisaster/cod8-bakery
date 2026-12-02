// @ts-check
/**
 * Mirrors the website's pre-order config (`pre-order-config` block of `web/index.html`): the
 * server has no other source for it. Change both places together.
 */

const SHOP_CONTACT = Object.freeze({
   name: 'Pekařství Lembas',
   address: 'Pekařská 4, Jindřichův Hradec',
   phone: '600 000 000',
});

module.exports = { SHOP_CONTACT };

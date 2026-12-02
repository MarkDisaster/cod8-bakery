// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />
/**
 * Mail goes out through the Resend API when `RESEND_API_KEY` is set (`mail.pb.js`), otherwise
 * through the SMTP server configured in the PocketBase dashboard. With neither nothing is sent:
 * `newMailClient()` would fall back to the system `sendmail`, which on a typical host silently
 * goes nowhere.
 *
 * The e-mail is a courtesy on top of the on-screen confirmation, so it never fails the order:
 * a failure is logged and the order stands.
 */

const { renderOrderEmail } = require('../domain/order-email.js');
const { SHOP_CONTACT } = require('../domain/shop-contact.js');
const { retentionDays } = require('./order-retention.js');
const { resendApiKey } = require('./resend.js');

/** The logo image, built from `apps/pre-order/public/` and served by this server. */
const EMAIL_HEADER_PATH = '/pre-order/email-header.png';

/**
 * @typedef {Omit<import('../domain/order-email.js').OrderEmailData, 'retentionDays'>
 *    & { email: string }} OrderConfirmation
 */

/**
 * @param {CoreApp} app
 * @param {OrderConfirmation} confirmation
 * @returns {boolean} whether an e-mail was handed to Resend or the SMTP server
 */
const sendOrderConfirmation = (app, confirmation) => {
   const settings = app.settings();
   if (!confirmation.email || !(settings.smtp.enabled || resendApiKey())) {
      return false;
   }
   try {
      const { subject, text, html } = renderOrderEmail(
         { ...confirmation, retentionDays: retentionDays() },
         SHOP_CONTACT,
         `${settings.meta.appURL}${EMAIL_HEADER_PATH}`,
      );
      app.newMailClient().send(
         new MailerMessage({
            from: { address: settings.meta.senderAddress, name: settings.meta.senderName },
            to: [{ address: confirmation.email }],
            subject,
            text,
            html,
         }),
      );
      return true;
   } catch (error) {
      // SMTP replies often quote the recipient; keep the customer's address out of the log.
      const reason = String(error).split(confirmation.email).join('<recipient>');
      app.logger().error(
         'Order confirmation e-mail failed',
         'order',
         confirmation.number,
         'error',
         reason,
      );
      return false;
   }
};

module.exports = { sendOrderConfirmation };

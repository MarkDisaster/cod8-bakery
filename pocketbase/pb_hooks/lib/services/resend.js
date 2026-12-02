// @ts-check
/// <reference path="../../../pb_data/types.d.ts" />
/**
 * Delivery through the Resend HTTPS API (https://resend.com/docs/api-reference/emails/send-email).
 * Hosts such as Railway block outbound SMTP on their smaller plans, so with `RESEND_API_KEY` set
 * every PocketBase e-mail goes out over HTTPS instead.
 */

const RESEND_API_URL = 'https://api.resend.com/emails';
const RESEND_REQUEST_TIMEOUT_S = 15;

/** @returns {string} the API key, empty when Resend is not used */
const resendApiKey = () => $os.getenv('RESEND_API_KEY');

/**
 * @param {{ address: string, name?: string }} contact
 * @returns {string}
 */
const formatContact = ({ address, name }) => (name ? `${name} <${address}>` : address);

/**
 * @param {mailer.Message} message
 * @throws {Error} when Resend does not accept the message
 */
const sendWithResend = (message) => {
   const response = $http.send({
      method: 'POST',
      url: $os.getenv('RESEND_API_URL') || RESEND_API_URL,
      headers: {
         Authorization: `Bearer ${resendApiKey()}`,
         'Content-Type': 'application/json',
      },
      body: JSON.stringify({
         from: formatContact(message.from),
         to: message.to.map(formatContact),
         cc: message.cc.map(formatContact),
         bcc: message.bcc.map(formatContact),
         subject: message.subject,
         html: message.html,
         text: message.text,
      }),
      timeout: RESEND_REQUEST_TIMEOUT_S,
   });
   if (response.statusCode < 200 || response.statusCode >= 300) {
      throw new Error(`Resend responded ${response.statusCode}`);
   }
};

module.exports = { resendApiKey, sendWithResend };

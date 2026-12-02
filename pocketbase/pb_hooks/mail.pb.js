/// <reference path="../pb_data/types.d.ts" />
/**
 * With `RESEND_API_KEY` set, every e-mail PocketBase sends (order confirmations, test e-mails
 * from the dashboard) goes through the Resend HTTPS API instead of SMTP.
 */

onMailerSend((e) => {
   const { resendApiKey, sendWithResend } = require(`${__hooks}/lib/services/resend.js`);
   if (!resendApiKey() || !e.message) {
      return e.next();
   }
   sendWithResend(e.message);
});

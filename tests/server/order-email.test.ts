import { describe, expect, it } from 'vitest';

import { renderOrderEmail } from '../../pocketbase/pb_hooks/lib/domain/order-email.js';
import { SHOP_CONTACT } from '../../pocketbase/pb_hooks/lib/domain/shop-contact.js';

describe('renderOrderEmail', () => {
   const email = renderOrderEmail(
      {
         number: '1202-03',
         date: '2026-12-02',
         pickupWindowLabel: '7–9',
         customerName: 'Jana <script>alert(1)</script>',
         note: 'chleba "nakrájet" & <b>díky</b>',
         lines: [
            { name: 'Žitný chléb', quantity: 2, price: 70 },
            { name: 'Rohlík', quantity: 10, price: 6 },
         ],
         total: 200,
         retentionDays: 30,
      },
      SHOP_CONTACT,
      'https://adm.example.test/pre-order/email-header.png',
   );

   it('escapes what the customer typed in the HTML version', () => {
      expect(email.html).not.toContain('<script>');
      expect(email.html).not.toContain('<b>díky</b>');
      expect(email.html).toContain('Jana &lt;script&gt;alert(1)&lt;/script&gt;');
      expect(email.html).toContain('chleba &quot;nakrájet&quot; &amp; &lt;b&gt;díky&lt;/b&gt;');
   });

   it('opens with the logo and thanks for the order', () => {
      expect(email.html).toContain(
         '<img src="https://adm.example.test/pre-order/email-header.png" width="280" height="200" alt="Pekařství Lembas"',
      );
      expect(email.text).toContain('děkujeme za objednávku, máme to zapsané.');
   });

   it('states the order number, pickup and total in the text version', () => {
      expect(email.subject).toBe('Objednávka č. 1202-03 — Pekařství Lembas');
      expect(email.text).toContain('Objednávka č. 1202-03');
      expect(email.text).toContain('středa 2. 12. mezi 7–9 h');
      expect(email.text).toContain('Celkem: 200\u00a0Kč');
   });
});

// @ts-check
/**
 * The texts follow the on-screen confirmation of the website (`Confirmation.tsx`).
 * The PocketBase runtime has no `Intl`, so dates and prices are formatted by hand.
 */

/** No-break space: keeps "1 250 Kč" on one line. */
const NBSP = '\u00a0';

const WEEKDAYS = ['neděle', 'pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota'];

/**
 * @typedef {{ name: string, quantity: number, price: number }} OrderEmailLine
 * @typedef {{ name: string, address: string, phone: string }} ShopContact
 * @typedef {{
 *    number: string,
 *    date: string,
 *    pickupWindowLabel: string,
 *    customerName: string,
 *    note: string,
 *    lines: OrderEmailLine[],
 *    total: number,
 *    retentionDays: number,
 * }} OrderEmailData
 */

/**
 * "2026-12-01" → "úterý 1. 12." — an absolute day, unlike the screen's "Zítra": the e-mail
 * is read later.
 *
 * @param {string} isoDate
 */
const formatEmailDay = (isoDate) => {
   const [, month, day] = isoDate.split('-').map(Number);
   const weekday = WEEKDAYS[new Date(`${isoDate}T12:00:00Z`).getUTCDay()];
   return `${weekday} ${day}. ${month}.`;
};

/**
 * "1250" → "1 250 Kč", like the website's `Intl.NumberFormat('cs-CZ')`.
 *
 * @param {number} amount
 */
const formatEmailPrice = (amount) =>
   `${String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)}${NBSP}Kč`;

/** @param {string} text */
const escapeHtml = (text) =>
   text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

/** @param {string} number */
const orderEmailSubject = (number) => `Objednávka č. ${number}`;

/**
 * @param {OrderEmailData} order
 * @param {ShopContact} shop
 * @param {string} headerImageUrl absolute URL of the logo image; e-mail clients load nothing else
 * @returns {{ subject: string, text: string, html: string }}
 */
const renderOrderEmail = (order, shop, headerImageUrl) => {
   const subject = `${orderEmailSubject(order.number)} — ${shop.name}`;
   const pickup = `${formatEmailDay(order.date)} mezi ${order.pickupWindowLabel} h`;
   const thanks = 'děkujeme za objednávku, máme to zapsané.';
   const payment = 'Platíte hotově nebo kartou až při vyzvednutí — stačí říct jméno.';
   const cancel = `Kdybyste nemohli přijít, zavolejte prosím na ${shop.phone}.`;
   const retention = `Objednávku i s vaším e-mailem smažeme ${order.retentionDays} dní po vyzvednutí.`;
   /** @param {OrderEmailLine} line */
   const lineText = (line) => `${line.quantity}× ${line.name}`;
   /** @param {OrderEmailLine} line */
   const linePrice = (line) => formatEmailPrice(line.quantity * line.price);

   const text = [
      `Dobrý den, ${order.customerName},`,
      '',
      `${thanks} ${orderEmailSubject(order.number)}.`,
      '',
      `Vyzvednutí: ${pickup}`,
      `Kde: ${shop.name}, ${shop.address}`,
      '',
      ...order.lines.map((line) => `${lineText(line)} — ${linePrice(line)}`),
      `Celkem: ${formatEmailPrice(order.total)}`,
      ...(order.note ? ['', `Poznámka: ${order.note}`] : []),
      '',
      payment,
      cancel,
      '',
      `${shop.name}`,
      `${shop.address} · tel. ${shop.phone}`,
      '',
      retention,
   ].join('\n');

   const cell = 'padding:4px 0';
   const html = `<!doctype html>
<html lang="cs">
<body style="margin:0;padding:24px 16px;background:#fbf8f1;color:#1f2a24;font:16px/1.5 system-ui,sans-serif">
<div style="max-width:560px;margin:0 auto">
<p style="margin:0 0 24px;text-align:center"><img src="${escapeHtml(headerImageUrl)}" width="280" height="200" alt="${escapeHtml(shop.name)}" style="display:inline-block;border:0;max-width:100%;height:auto"></p>
<p>Dobrý den, ${escapeHtml(order.customerName)},</p>
<p>${escapeHtml(thanks)}</p>
<p style="font-size:20px;font-weight:bold;margin:16px 0">${escapeHtml(orderEmailSubject(order.number))}</p>
<p><strong>Vyzvednutí:</strong> ${escapeHtml(pickup)}<br><strong>Kde:</strong> ${escapeHtml(`${shop.name}, ${shop.address}`)}</p>
<table style="width:100%;border-collapse:collapse">
${order.lines
   .map(
      (line) =>
         `<tr><td style="${cell}">${escapeHtml(lineText(line))}</td><td style="${cell};text-align:right;white-space:nowrap">${linePrice(line)}</td></tr>`,
   )
   .join('\n')}
<tr><td style="${cell};border-top:1px solid #d8d2c4;font-weight:bold">Celkem</td><td style="${cell};border-top:1px solid #d8d2c4;font-weight:bold;text-align:right;white-space:nowrap">${formatEmailPrice(order.total)}</td></tr>
</table>
${order.note ? `<p><strong>Poznámka:</strong> ${escapeHtml(order.note)}</p>\n` : ''}<p>${escapeHtml(payment)}<br>${escapeHtml(cancel)}</p>
<p style="margin-top:24px">${escapeHtml(shop.name)}<br>${escapeHtml(shop.address)} · tel. ${escapeHtml(shop.phone)}</p>
<p style="color:#6b6b6b;font-size:13px">${escapeHtml(retention)}</p>
</div>
</body>
</html>`;

   return { subject, text, html };
};

module.exports = { renderOrderEmail, formatEmailDay, formatEmailPrice };

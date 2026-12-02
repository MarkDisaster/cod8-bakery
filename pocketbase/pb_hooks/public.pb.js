/// <reference path="../pb_data/types.d.ts" />
/**
 * Public API used by the order form on the website.
 *
 *    GET  /api/bakery/days                    the next three days the bakery bakes (Prague) and
 *                                             whether they take orders
 *    GET  /api/bakery/availability?date=      what can be ordered for a day, how much is left,
 *                                             and what is baked for the counter only
 *    POST /api/bakery/orders                  place an order
 *
 * Day status fields (both GET routes):
 *    isOpen         the day takes customer orders right now
 *    closedReason   why not ('' when open):
 *                      'no_preorders'   nothing to pre-order that day (no sale day or no
 *                                       quota), the counter is open
 *                      'closed'         the bakery does not bake that day: closed in Plán
 *                                       pečení or by the opening hours
 *                      'after_hours'    the shop has already closed that day (availability only;
 *                                       the day list leaves today out instead)
 *                      'past_deadline'  pre-orders are over, the counter is open
 *    reason         the same in Czech, ready to show (availability only)
 *
 * Opening hours, Prague wall-clock times:
 *    DayHours       { closed: boolean, opens: "HH:MM", closes: "HH:MM" }
 *    OpeningHours   { weekdays: DayHours, weekendsAndHolidays: DayHours } — Monday to Friday;
 *                   Saturday, Sunday and Czech public holidays
 *
 * GET /api/bakery/days also returns
 *    openingHours   both groups (OpeningHours)
 *    days[]         the next three days the bakery bakes, from today (dropped once the shop
 *                   has closed); closed days are skipped
 *    retentionDays  days an order is kept after its pickup day (`ORDER_RETENTION_DAYS`,
 *                   default 30) — for the privacy notice
 *
 * GET /api/bakery/availability also returns
 *    hours          the opening hours of that date's group (DayHours)
 *
 * A date without its own sale day follows the default day (lib/services/day-plan.js); without
 * a default day it shows the price list only ('no_preorders').
 *
 * Handlers run in isolated contexts (they do not see top-level variables of this file),
 * so everything they need is required inside the handler.
 */

routerAdd('GET', '/api/bakery/days', (e) => {
   const { getProductsById } = require(`${__hooks}/lib/data/catalog.js`);
   const { buildUpcomingDays, calendarDaysFrom } = require(
      `${__hooks}/lib/domain/upcoming-days.js`,
   );
   const { pragueIsoDate } = require(`${__hooks}/lib/domain/prague-time.js`);
   const { getDayPlan } = require(`${__hooks}/lib/services/day-plan.js`);
   const { getOpeningHours, shopHoursOn } = require(`${__hooks}/lib/services/opening-hours.js`);
   const { retentionDays } = require(`${__hooks}/lib/services/order-retention.js`);

   const now = new Date();
   const today = pragueIsoDate(now);
   const openingHours = getOpeningHours(e.app);
   const productsById = getProductsById(e.app);
   const saleDays = [];
   const offeredDates = new Set();
   for (const date of calendarDaysFrom(today)) {
      const plan = getDayPlan(e.app, date, { today, isStaff: false, openingHours });
      if (!plan.day) {
         continue;
      }
      saleDays.push({ date, closed: plan.day.closed, orderDeadline: plan.day.orderDeadline });
      const hasOffer = plan.quotas.some(
         (quota) => quota.preorderLimit > 0 && productsById.get(quota.productId)?.isActive,
      );
      if (hasOffer) {
         offeredDates.add(date);
      }
   }
   const days = buildUpcomingDays({
      today,
      now,
      saleDays,
      offeredDates,
      shopHoursOn: (date) => shopHoursOn(openingHours, date),
   });
   return e.json(200, { openingHours, retentionDays: retentionDays(), days });
});

routerAdd('GET', '/api/bakery/availability', (e) => {
   const { requireDateQuery } = require(`${__hooks}/lib/http.js`);
   const { listOrderedPieces, sumByProduct } = require(`${__hooks}/lib/data/orders.js`);
   const { getProductsById } = require(`${__hooks}/lib/data/catalog.js`);
   const { computeAvailability } = require(`${__hooks}/lib/domain/capacity.js`);
   const { customerDayStatus } = require(`${__hooks}/lib/domain/upcoming-days.js`);
   const { pickupWindowsFor } = require(`${__hooks}/lib/domain/pickup-windows.js`);
   const { hoursOn } = require(`${__hooks}/lib/domain/opening-hours.js`);
   const { pragueIsoDate } = require(`${__hooks}/lib/domain/prague-time.js`);
   const { getDayPlan } = require(`${__hooks}/lib/services/day-plan.js`);
   const { getOpeningHours, shopHoursOn } = require(`${__hooks}/lib/services/opening-hours.js`);

   const date = requireDateQuery(e);
   const openingHours = getOpeningHours(e.app);
   const hours = hoursOn(openingHours, date);
   const shopHours = shopHoursOn(openingHours, date);
   const now = new Date();
   const plan = getDayPlan(e.app, date, {
      today: pragueIsoDate(now),
      isStaff: false,
      openingHours,
   });
   const { day } = plan;
   if (!day) {
      const status = customerDayStatus(null, false, now, shopHours);
      return e.json(200, {
         date,
         isOpen: false,
         closedReason: status.open ? '' : status.code,
         reason: status.open ? '' : status.reason,
         hours,
         pickupWindows: pickupWindowsFor(hours),
         products: [],
         counterOnly: [],
      });
   }

   const productsById = getProductsById(e.app);
   const activeQuotas = plan.quotas.filter((quota) => productsById.get(quota.productId)?.isActive);
   const quotas = activeQuotas.filter((quota) => quota.preorderLimit > 0);
   const counterOnly = activeQuotas
      .filter((quota) => quota.preorderLimit === 0 && quota.counterExtra > 0)
      .map((quota) => ({
         productId: quota.productId,
         webName: productsById.get(quota.productId)?.webName ?? '',
      }));
   const ordered = plan.record ? sumByProduct(listOrderedPieces(e.app, plan.record.id)) : new Map();
   const availability = computeAvailability(quotas, ordered);
   const status = customerDayStatus(day, quotas.length > 0, now, shopHours);
   const products = quotas
      .map((quota) => ({ quota, product: productsById.get(quota.productId) }))
      .sort((a, b) => (a.product?.sortOrder ?? 0) - (b.product?.sortOrder ?? 0))
      .map(({ quota, product }) => ({
         productId: quota.productId,
         webName: product?.webName ?? '',
         price: product?.price ?? 0,
         remaining: availability.get(quota.productId)?.remaining ?? 0,
      }));

   return e.json(200, {
      date,
      isOpen: status.open,
      closedReason: status.open ? '' : status.code,
      reason: status.open ? '' : status.reason,
      hours,
      orderDeadline: day.orderDeadline,
      pickupWindows: pickupWindowsFor(hours),
      products,
      counterOnly,
   });
});

routerAdd('POST', '/api/bakery/orders', (e) => {
   const { placeOrder } = require(`${__hooks}/lib/services/place-order.js`);
   const { isStaff } = require(`${__hooks}/lib/http.js`);
   const { CS } = require(`${__hooks}/lib/i18n/cs.js`);

   const body = e.requestInfo().body ?? {};
   // Honeypot: the form has a visually hidden `website` field that humans leave empty.
   if (body.website) {
      throw new BadRequestError(CS.order.rejected);
   }

   const result = placeOrder(e.app, body, { isStaff: isStaff(e), now: new Date() });
   if (!result.ok) {
      const message = result.errors.join(' ');
      if ('conflict' in result) {
         throw new ApiError(422, message);
      }
      // Field messages in PocketBase's validation error shape: { field: { code, message } }
      const data = Object.fromEntries(
         Object.entries(result.fieldErrors).map(([field, text]) => [
            field,
            new ValidationError('invalid', text),
         ]),
      );
      throw new BadRequestError(message, data);
   }
   return e.json(result.created ? 201 : 200, result.order);
});

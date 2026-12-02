/// <reference path="../pb_data/types.d.ts" />
/**
 * Staff API used by the admin (requires a `users` auth record).
 *
 *    GET /api/bakery/staff/day?date=          day settings + every active product with its quota
 *    PUT /api/bakery/staff/day                save day settings and quotas in one go
 *    GET /api/bakery/staff/default-day        the default day: { products: [{ productId, name,
 *                                             category, price, preorderLimit, counterExtra }] }
 *    PUT /api/bakery/staff/default-day        { quotas: [{ productId, preorderLimit,
 *                                             counterExtra }] } → 204
 *    GET /api/bakery/staff/production?date=   production sheet
 *    GET /api/bakery/staff/pickup?date=       orders to hand out, with items
 *    GET /api/bakery/staff/opening-hours      OpeningHours
 *    PUT /api/bakery/staff/opening-hours      OpeningHours (both groups) → OpeningHours;
 *                                             400 with field errors keyed "weekdays.closes" etc.
 *    POST /api/bakery/staff/orders/{id}/status
 *                                             { status: "pending" | "picked_up" | "cancelled" }
 *                                             → { id, status }; 400 when reinstating a cancelled
 *                                             order no longer fits the quota, 404 unknown order
 *
 * Opening hours, Prague wall-clock times:
 *    DayHours       { closed: boolean, opens: "HH:MM", closes: "HH:MM" }, opens < closes when open
 *    OpeningHours   { weekdays: DayHours, weekendsAndHolidays: DayHours } — Monday to Friday;
 *                   Saturday, Sunday and Czech public holidays
 * Customers cannot order for a day whose group is closed, nor after that group's `closes`;
 * no order deadline may be later. Staff may still record orders on both.
 *
 * GET /staff/day also returns the date's `hours` (DayHours), `holiday` (name of the Czech public
 * holiday, '' when none) and `latestOrderDeadline` (ISO instant). For an open day without its
 * own sale day it answers `exists: false, usesDefaults: true` with the default quotas and
 * deadline; saving the day, or its first order, gives it its own sale day.
 *
 * An order's status changes only through the status route: reinstating a cancelled order takes
 * pieces from the quota again, so capacity is re-checked in a transaction.
 *
 * `pickupWindows` (production and pickup routes): the windows the day offers by its opening
 * hours, plus any window an existing order already has.
 *
 * Handlers run in isolated contexts, so everything they need is required inside the handler.
 */

routerAdd(
   'GET',
   '/api/bakery/staff/day',
   (e) => {
      const { requireDateQuery } = require(`${__hooks}/lib/http.js`);
      const { listOrderedPieces, sumByProduct } = require(`${__hooks}/lib/data/orders.js`);
      const { listProducts } = require(`${__hooks}/lib/data/catalog.js`);
      const { latestOrderDeadline } = require(`${__hooks}/lib/domain/pickup-windows.js`);
      const { hoursOn } = require(`${__hooks}/lib/domain/opening-hours.js`);
      const { czechHolidayOn } = require(`${__hooks}/lib/domain/czech-holidays.js`);
      const { pragueIsoDate } = require(`${__hooks}/lib/domain/prague-time.js`);
      const { getDayPlan } = require(`${__hooks}/lib/services/day-plan.js`);
      const { getOpeningHours } = require(`${__hooks}/lib/services/opening-hours.js`);

      const date = requireDateQuery(e);
      const openingHours = getOpeningHours(e.app);
      const hours = hoursOn(openingHours, date);
      const plan = getDayPlan(e.app, date, {
         today: pragueIsoDate(new Date()),
         isStaff: true,
         openingHours,
      });
      const { day } = plan;
      const quotaByProduct = new Map(plan.quotas.map((quota) => [quota.productId, quota]));
      const ordered = plan.record
         ? sumByProduct(listOrderedPieces(e.app, plan.record.id))
         : new Map();

      return e.json(200, {
         date,
         exists: Boolean(plan.record),
         usesDefaults: plan.usesDefaults,
         closed: day?.closed ?? false,
         orderDeadline: day?.orderDeadline ?? '',
         latestOrderDeadline: latestOrderDeadline(date, hours).toISOString(),
         hours,
         holiday: czechHolidayOn(date),
         note: day?.note ?? '',
         products: listProducts(e.app)
            .filter((product) => product.isActive || quotaByProduct.has(product.id))
            .map((product) => ({
               productId: product.id,
               name: product.webName || product.name,
               category: product.category,
               price: product.price,
               preorderLimit: quotaByProduct.get(product.id)?.preorderLimit ?? 0,
               counterExtra: quotaByProduct.get(product.id)?.counterExtra ?? 0,
               ordered: ordered.get(product.id) ?? 0,
            })),
      });
   },
   $apis.requireAuth('users'),
);

routerAdd(
   'PUT',
   '/api/bakery/staff/day',
   (e) => {
      const { isIsoDate } = require(`${__hooks}/lib/domain/orders.js`);
      const { findSaleDayRecord, getQuotaRecordsByProduct } = require(
         `${__hooks}/lib/data/sale-days.js`,
      );
      const { listOrderedPieces, sumByProduct } = require(`${__hooks}/lib/data/orders.js`);
      const { CS } = require(`${__hooks}/lib/i18n/cs.js`);

      const body = e.requestInfo().body ?? {};
      if (!isIsoDate(body.date)) {
         throw new BadRequestError(CS.staff.invalidDate);
      }
      const { toPieceCount } = require(`${__hooks}/lib/domain/default-day.js`);

      const { latestOrderDeadlineTime, latestOrderDeadline } = require(
         `${__hooks}/lib/domain/pickup-windows.js`,
      );
      const { hoursOn } = require(`${__hooks}/lib/domain/opening-hours.js`);
      const { getOpeningHours } = require(`${__hooks}/lib/services/opening-hours.js`);
      const hours = hoursOn(getOpeningHours(e.app), body.date);
      const deadline = typeof body.orderDeadline === 'string' ? body.orderDeadline : '';
      const deadlineTime = Date.parse(deadline);
      if (
         deadline &&
         (Number.isNaN(deadlineTime) ||
            deadlineTime > latestOrderDeadline(body.date, hours).getTime())
      ) {
         const message = CS.staff.deadlineTooLate(latestOrderDeadlineTime(hours));
         throw new BadRequestError(message, {
            orderDeadline: new ValidationError('invalid', message),
         });
      }

      e.app.runInTransaction((tx) => {
         const day =
            findSaleDayRecord(tx, body.date) ??
            new Record(tx.findCollectionByNameOrId('sale_days'));
         day.set('date', body.date);
         day.set('is_closed', Boolean(body.closed));
         day.set('order_deadline', deadline);
         day.set('note', typeof body.note === 'string' ? body.note.slice(0, 300) : '');
         tx.save(day);

         const existing = getQuotaRecordsByProduct(tx, day.id);
         const ordered = sumByProduct(listOrderedPieces(tx, day.id));
         const quotasCollection = tx.findCollectionByNameOrId('quotas');

         for (const entry of Array.isArray(body.quotas) ? body.quotas : []) {
            const productId = String(entry?.productId ?? '');
            const preorderLimit = toPieceCount(entry?.preorderLimit);
            const counterExtra = toPieceCount(entry?.counterExtra);
            if ((ordered.get(productId) ?? 0) > preorderLimit) {
               throw new BadRequestError(CS.staff.quotaBelowOrdered);
            }

            let quota = existing.get(productId);
            if (!quota && preorderLimit === 0 && counterExtra === 0) {
               continue;
            }
            if (!quota) {
               quota = new Record(quotasCollection);
               quota.set('sale_day', day.id);
               quota.set('product', productId);
            }
            quota.set('preorder_limit', preorderLimit);
            quota.set('counter_extra', counterExtra);
            tx.save(quota);
         }
      });
      return e.noContent(204);
   },
   $apis.requireAuth('users'),
);

routerAdd(
   'GET',
   '/api/bakery/staff/production',
   (e) => {
      const { requireDateQuery } = require(`${__hooks}/lib/http.js`);
      const { listOrderedPieces, sumByProductAndWindow } = require(`${__hooks}/lib/data/orders.js`);
      const { listProducts } = require(`${__hooks}/lib/data/catalog.js`);
      const { buildProductionSheet } = require(`${__hooks}/lib/domain/production.js`);
      const { windowsInUse } = require(`${__hooks}/lib/domain/pickup-windows.js`);
      const { hoursOn } = require(`${__hooks}/lib/domain/opening-hours.js`);
      const { pragueIsoDate } = require(`${__hooks}/lib/domain/prague-time.js`);
      const { getDayPlan } = require(`${__hooks}/lib/services/day-plan.js`);
      const { getOpeningHours } = require(`${__hooks}/lib/services/opening-hours.js`);

      const date = requireDateQuery(e);
      const openingHours = getOpeningHours(e.app);
      const plan = getDayPlan(e.app, date, {
         today: pragueIsoDate(new Date()),
         isStaff: true,
         openingHours,
      });
      const pieces = plan.record ? listOrderedPieces(e.app, plan.record.id) : [];
      const pickupWindows = windowsInUse(
         hoursOn(openingHours, date),
         pieces.map((piece) => piece.pickupWindow),
      );
      if (!plan.day || plan.day.closed) {
         return e.json(200, { date, pickupWindows, rows: [] });
      }
      const products = listProducts(e.app).map((product) => ({
         id: product.id,
         name: product.webName || product.name,
         category: product.category,
      }));
      const rows = buildProductionSheet(
         products,
         plan.quotas,
         sumByProductAndWindow(pieces),
         pickupWindows,
      );
      return e.json(200, { date, pickupWindows, rows });
   },
   $apis.requireAuth('users'),
);

routerAdd(
   'GET',
   '/api/bakery/staff/pickup',
   (e) => {
      const { requireDateQuery } = require(`${__hooks}/lib/http.js`);
      const { findSaleDayRecord } = require(`${__hooks}/lib/data/sale-days.js`);
      const { listOrdersWithItems } = require(`${__hooks}/lib/data/orders.js`);
      const { getProductsById, displayName } = require(`${__hooks}/lib/data/catalog.js`);
      const { windowsInUse } = require(`${__hooks}/lib/domain/pickup-windows.js`);
      const { hoursOn } = require(`${__hooks}/lib/domain/opening-hours.js`);
      const { getOpeningHours } = require(`${__hooks}/lib/services/opening-hours.js`);

      const date = requireDateQuery(e);
      const hours = hoursOn(getOpeningHours(e.app), date);
      const dayRecord = findSaleDayRecord(e.app, date);
      if (!dayRecord) {
         return e.json(200, { date, pickupWindows: windowsInUse(hours, []), orders: [] });
      }
      const productsById = getProductsById(e.app);
      const orders = listOrdersWithItems(e.app, dayRecord.id).map((order) => ({
         ...order,
         items: order.items.map((item) => ({
            ...item,
            name: displayName(productsById.get(item.productId)),
         })),
      }));
      const pickupWindows = windowsInUse(
         hours,
         orders.map((order) => order.pickupWindow),
      );
      return e.json(200, { date, pickupWindows, orders });
   },
   $apis.requireAuth('users'),
);

routerAdd(
   'GET',
   '/api/bakery/staff/default-day',
   (e) => {
      const { listProducts } = require(`${__hooks}/lib/data/catalog.js`);
      const { getDefaultQuotas } = require(`${__hooks}/lib/services/day-plan.js`);

      const quotaByProduct = new Map(
         getDefaultQuotas(e.app).map((quota) => [quota.productId, quota]),
      );
      return e.json(200, {
         products: listProducts(e.app)
            .filter((product) => product.isActive || quotaByProduct.has(product.id))
            .map((product) => ({
               productId: product.id,
               name: product.webName || product.name,
               category: product.category,
               price: product.price,
               preorderLimit: quotaByProduct.get(product.id)?.preorderLimit ?? 0,
               counterExtra: quotaByProduct.get(product.id)?.counterExtra ?? 0,
            })),
      });
   },
   $apis.requireAuth('users'),
);

routerAdd(
   'PUT',
   '/api/bakery/staff/default-day',
   (e) => {
      const { getProductsById } = require(`${__hooks}/lib/data/catalog.js`);
      const { setDefaultQuotas } = require(`${__hooks}/lib/services/day-plan.js`);

      const body = e.requestInfo().body ?? {};
      setDefaultQuotas(e.app, body.quotas, new Set(getProductsById(e.app).keys()));
      return e.noContent(204);
   },
   $apis.requireAuth('users'),
);

routerAdd(
   'GET',
   '/api/bakery/staff/opening-hours',
   (e) => {
      const { getOpeningHours } = require(`${__hooks}/lib/services/opening-hours.js`);

      return e.json(200, getOpeningHours(e.app));
   },
   $apis.requireAuth('users'),
);

routerAdd(
   'PUT',
   '/api/bakery/staff/opening-hours',
   (e) => {
      const { setOpeningHours } = require(`${__hooks}/lib/services/opening-hours.js`);
      const { CS } = require(`${__hooks}/lib/i18n/cs.js`);

      const result = setOpeningHours(e.app, e.requestInfo().body);
      if (!result.ok) {
         // Field messages in PocketBase's validation error shape: { field: { code, message } }
         const data = Object.fromEntries(
            Object.entries(result.fieldErrors).map(([field, text]) => [
               field,
               new ValidationError('invalid', text),
            ]),
         );
         throw new BadRequestError(CS.openingHours.invalid, data);
      }
      return e.json(200, result.value);
   },
   $apis.requireAuth('users'),
);

routerAdd(
   'POST',
   '/api/bakery/staff/orders/{id}/status',
   (e) => {
      const { setOrderStatus } = require(`${__hooks}/lib/services/order-status.js`);
      const { CS } = require(`${__hooks}/lib/i18n/cs.js`);

      const body = e.requestInfo().body ?? {};
      const result = setOrderStatus(e.app, e.request.pathValue('id'), body.status);
      if (!result.ok) {
         if ('notFound' in result) {
            throw new NotFoundError(CS.staff.orderNotFound);
         }
         throw new BadRequestError(result.errors.join(' '));
      }
      return e.json(200, { id: result.id, status: result.status });
   },
   $apis.requireAuth('users'),
);

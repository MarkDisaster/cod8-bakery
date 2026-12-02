export type PickupWindow = {
   id: string;
   from: string;
   to: string;
   label: string;
};

/**
 * Prague wall-clock times "HH:MM". When the group is open, `opens` is earlier than `closes`; a
 * closed group keeps its times only as a prefill for reopening it ('' when there are none).
 */
export type DayHours = {
   closed: boolean;
   opens: string;
   closes: string;
};

export type DayGroup = 'weekdays' | 'weekendsAndHolidays';

/** Monday to Friday, and Saturday, Sunday and Czech public holidays. */
export type OpeningHours = Record<DayGroup, DayHours>;

/**
 * Why a day takes no orders ('' when it does): 'no_preorders' nothing to pre-order that day (the
 * counter is open), 'closed' the bakery doesn't bake (closed that day in Plán pečení or by the opening
 * hours), 'after_hours' the shop has closed for the day, 'past_deadline' pre-orders are over but
 * the counter is open.
 */
export type ClosedReason = '' | 'no_preorders' | 'closed' | 'after_hours' | 'past_deadline';

export type OrderableProduct = {
   productId: string;
   webName: string;
   price: number;
   remaining: number;
};

export type Availability = {
   date: string;
   isOpen: boolean;
   closedReason: ClosedReason;
   /** Why the day takes no orders, in Czech ('' when it does). */
   reason: string;
   /** The opening hours of the date's group (weekday, or weekend/public holiday). */
   hours: DayHours;
   orderDeadline?: string;
   pickupWindows: PickupWindow[];
   products: OrderableProduct[];
   /** Baked that day for the counter only — bought in the shop, never pre-ordered. */
   counterOnly: Array<{ productId: string; webName: string }>;
};

export type OrderLineRequest = {
   productId: string;
   quantity: number;
};

export type OrderRequest = {
   date: string;
   pickupWindow: string;
   customerName: string;
   phone: string;
   /** Optional; empty means no confirmation e-mail. */
   email: string;
   note: string;
   lines: OrderLineRequest[];
   clientKey: string;
   website: string;
};

export type PlacedOrder = {
   id: string;
   number: string;
   date: string;
   pickupWindow: string;
   customerName: string;
   total: number;
};

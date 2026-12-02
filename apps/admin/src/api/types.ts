import type { DayHours, OrderRequest, PickupWindow } from '@lembas/shared/api/types';

// Sale days (`/api/bakery/staff/day`)

export type DayProduct = {
   productId: string;
   name: string;
   category: string;
   price: number;
   preorderLimit: number;
   counterExtra: number;
   ordered: number;
};

export type StaffDay = {
   date: string;
   /** The day has its own quotas: saved in Plán pečení, or created by its first order. */
   exists: boolean;
   /** No quotas of its own yet: the day is planned by the default day ("Výchozí plán"). */
   usesDefaults: boolean;
   closed: boolean;
   orderDeadline: string;
   /**
    * When the day's last pickup window opens, or the shop closes that day if earlier; a later
    * deadline is refused.
    */
   latestOrderDeadline: string;
   /** The opening hours of the date's group (weekday, or weekend/public holiday). */
   hours: DayHours;
   /** The name of the Czech public holiday on the date, '' when it is not one. */
   holiday: string;
   note: string;
   products: DayProduct[];
};

// The default plan (`/api/bakery/staff/default-day`): the quotas of a day that has none of its own

export type DefaultDayProduct = Omit<DayProduct, 'ordered'>;

export type DefaultDay = {
   products: DefaultDayProduct[];
};

export type QuotaValues = { productId: string; preorderLimit: number; counterExtra: number };

// Pickup list (`GET /api/bakery/staff/pickup`) and the `orders` records it shows

export type PickupItem = {
   productId: string;
   quantity: number;
   name: string;
   price: number;
};

export type OrderStatus = 'pending' | 'picked_up' | 'cancelled';

export type PickupOrder = {
   id: string;
   number: string;
   customerName: string;
   phone: string;
   note: string;
   pickupWindow: string;
   status: OrderStatus;
   source: 'web' | 'phone';
   items: PickupItem[];
};

export type PickupList = {
   pickupWindows: PickupWindow[];
   orders: PickupOrder[];
};

// Production sheet (`GET /api/bakery/staff/production`)

export type ProductionRow = {
   productId: string;
   name: string;
   category: string;
   ordered: number;
   counterExtra: number;
   total: number;
   byPickupWindow: Record<string, number>;
};

export type ProductionSheet = {
   pickupWindows: PickupWindow[];
   rows: ProductionRow[];
};

// What the quotas screen saves (`PUT /api/bakery/staff/day`)

export type DayInput = {
   date: string;
   closed: boolean;
   orderDeadline: string;
   note: string;
   quotas: QuotaValues[];
};

// Phone orders (`POST /api/bakery/orders`)

/** A phone order: no e-mail confirmation and no spam trap. */
export type NewOrder = Omit<OrderRequest, 'email' | 'website'>;

// POS (KASAmax) and website content

export type SyncSummary = {
   itemCount: number;
   updated: number;
   created: number;
   missing: number;
   pricesChanged: number;
};

export type AwaitingProduct = {
   productId: string;
   name: string;
   price: number;
   /** The item's sales group in the POS; preselects the website category when one matches. */
   posCategory: string;
};

/** Where a new POS item goes on the website: the "Dnes pečeme" board and/or the price list. */
export type PublishInput = {
   /** Required with `onMenu`; an item only for the board is stored by the server. */
   category: string;
   onMenu: boolean;
   onBoard: boolean;
};

export type PublishResult = PublishInput & { webName: string };

export type PosStatus = {
   lastSync: (SyncSummary & { at: string }) | null;
   awaitingDecision: AwaitingProduct[];
   goneFromPos: Array<{ productId: string; webName: string }>;
};

export type ProductLink = {
   web_name: string;
   name: string;
   pos_id: string;
   in_pos: boolean;
};

export type ContentUpdate = {
   cenik: Menu;
   tabule: Board & { polozky: unknown[] };
};

export type ContentRecord = {
   id: string;
   cenik: unknown;
   tabule: Partial<Board> | null;
};

// Website price list and board (shape owned by the existing site, hence Czech names)

export type MenuItem = {
   nazev: string;
   popis?: string;
   stitek?: string;
   cena: number | '';
   skryto?: boolean;
   tabule?: boolean;
};

export type MenuCategory = {
   nazev: string;
   ikona?: string;
   polozky: MenuItem[];
};

export type Menu = MenuCategory[];

export type Board = {
   datum: string;
   poznamka: string;
};

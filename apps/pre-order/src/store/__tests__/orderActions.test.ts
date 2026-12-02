import { ApiError, GENERIC_ERROR_MESSAGE } from '@lembas/shared/api/apiError';
import type { Availability, OrderableProduct, PlacedOrder } from '@lembas/shared/api/types';
import { describe, expect, it, vi } from 'vitest';

import type { Api } from '@/api/apiClient';
import type { SaleDay, SaleDays } from '@/api/types';
import { createAppState } from '@/store/appStore';
import { createOrderActions } from '@/store/orderActions';
import type { AttemptStorage } from '@/store/orderAttemptStore';
import { createOrderAttemptStore } from '@/store/orderAttemptStore';
import type { CustomerDetails } from '@/store/types';

const TODAY = '2026-12-01';
const TOMORROW = '2026-12-02';
const LATER = '2026-12-03';

const NO_ANSWER = 'Server neodpovídá.';
const REFUSAL = 'Rohlík: zbývá už jen 1 ks.';

const CUSTOMER: CustomerDetails = {
   customerName: 'Jana Nováková',
   phone: '600 123 456',
   email: '',
   note: '',
   pickupWindow: 'morning',
   website: '',
};

const PLACED: PlacedOrder = {
   id: 'order1',
   number: '1202-01',
   date: TOMORROW,
   pickupWindow: 'morning',
   customerName: CUSTOMER.customerName,
   total: 20,
};

const rohlik = (remaining: number): OrderableProduct => ({
   productId: 'rohlik',
   webName: 'Rohlík',
   price: 10,
   remaining,
});

const availabilityOf = (date: string, products: OrderableProduct[]): Availability => ({
   date,
   isOpen: true,
   closedReason: '',
   reason: '',
   hours: { closed: false, opens: '07:00', closes: '13:00' },
   pickupWindows: [],
   products,
   counterOnly: [],
});

const saleDays = (days: SaleDay[]): SaleDays => ({
   openingHours: {
      weekdays: { closed: false, opens: '07:00', closes: '13:00' },
      weekendsAndHolidays: { closed: true, opens: '', closes: '' },
   },
   days,
});

const openDay = (date: string): SaleDay => ({
   date,
   isOpen: true,
   closedReason: '',
   orderDeadline: '',
});

const pastDeadline = (date: string): SaleDay => ({
   date,
   isOpen: false,
   closedReason: 'past_deadline',
   orderDeadline: '',
});

const deferred = <T>() => {
   let resolve: (value: T) => void = () => {};
   const promise = new Promise<T>((resolvePromise) => {
      resolve = resolvePromise;
   });
   return { promise, resolve };
};

const createFakeStorage = () => {
   const items = new Map<string, string>();
   const storage: AttemptStorage = {
      getItem: (key) => items.get(key) ?? null,
      setItem: (key, value) => {
         items.set(key, value);
      },
      removeItem: (key) => {
         items.delete(key);
      },
   };
   return { storage, items };
};

/** The module as started on one page load; `storage` outlives it like the tab's sessionStorage. */
const loadPage = (storage: AttemptStorage | null = null) => {
   const api = {
      getDays: vi.fn<Api['getDays']>(),
      getAvailability: vi.fn<Api['getAvailability']>(),
      placeOrder: vi.fn<Api['placeOrder']>(),
   };
   const state = createAppState();
   const actions = createOrderActions(api, state, createOrderAttemptStore(storage));
   return { api, state, actions };
};

/** A page with tomorrow selected, `remaining` rolls on offer and two of them in the cart. */
const loadPageWithCart = async (remaining = 5, storage: AttemptStorage | null = null) => {
   const page = loadPage(storage);
   page.api.getAvailability.mockResolvedValue(availabilityOf(TOMORROW, [rohlik(remaining)]));
   await page.actions.selectDate(TOMORROW);
   page.actions.changeQuantity('rohlik', 1);
   page.actions.changeQuantity('rohlik', 1);
   return page;
};

describe('start', () => {
   it('selects the first day that takes orders and loads its offer', async () => {
      const { api, state, actions } = loadPage();
      api.getDays.mockResolvedValue(
         saleDays([pastDeadline(TODAY), openDay(TOMORROW), openDay(LATER)]),
      );
      api.getAvailability.mockResolvedValue(availabilityOf(TOMORROW, [rohlik(5)]));

      await actions.start();

      expect(state.status.value).toBe('ready');
      expect(state.selectedDate.value).toBe(TOMORROW);
      expect(state.availability.value?.date).toBe(TOMORROW);
   });

   it('shows the first day when none takes orders', async () => {
      const { api, state, actions } = loadPage();
      api.getDays.mockResolvedValue(saleDays([pastDeadline(TODAY), pastDeadline(TOMORROW)]));
      api.getAvailability.mockResolvedValue(availabilityOf(TODAY, []));

      await actions.start();

      expect(state.selectedDate.value).toBe(TODAY);
   });

   it('turns unavailable when the days cannot be loaded', async () => {
      const { api, state, actions } = loadPage();
      api.getDays.mockRejectedValue(new ApiError(NO_ANSWER));

      await actions.start();

      expect(state.status.value).toBe('unavailable');
      expect(api.getAvailability).not.toHaveBeenCalled();
   });
});

describe('availability', () => {
   it('keeps the offer and the cart when a refresh fails, and choosing the day again retries', async () => {
      const { api, state, actions } = await loadPageWithCart();
      const loaded = state.availability.value;

      api.getAvailability.mockRejectedValueOnce(new ApiError(NO_ANSWER));
      await actions.refreshAvailability();

      expect(state.error.value).toBe(NO_ANSWER);
      expect(state.availability.value).toBe(loaded);
      expect(state.cartLines.value).toEqual([{ product: rohlik(5), quantity: 2 }]);

      api.getAvailability.mockResolvedValueOnce(availabilityOf(TOMORROW, [rohlik(1)]));
      await actions.selectDate(TOMORROW);

      expect(state.error.value).toBe('');
      expect(state.cart.value).toEqual({ rohlik: 1 });
   });

   it('lets a first load that failed be retried', async () => {
      const { api, state, actions } = loadPage();
      api.getAvailability.mockRejectedValueOnce(new ApiError(NO_ANSWER));

      await actions.selectDate(TOMORROW);

      expect(state.availability.value).toBeNull();
      expect(state.error.value).toBe(NO_ANSWER);

      api.getAvailability.mockResolvedValueOnce(availabilityOf(TOMORROW, [rohlik(5)]));
      await actions.refreshAvailability();

      expect(state.availability.value?.date).toBe(TOMORROW);
      expect(state.error.value).toBe('');
   });

   it('words a failure that is not an ApiError generically', async () => {
      const { api, state, actions } = loadPage();
      api.getAvailability.mockRejectedValueOnce(new TypeError('x is not a function'));

      await actions.selectDate(TOMORROW);

      expect(state.error.value).toBe(GENERIC_ERROR_MESSAGE);
   });

   it('shows the day chosen last, whichever answer arrives last', async () => {
      const { api, state, actions } = loadPage();
      const tomorrow = deferred<Availability>();
      const later = deferred<Availability>();
      api.getAvailability.mockReturnValueOnce(tomorrow.promise).mockReturnValueOnce(later.promise);

      const firstSwitch = actions.selectDate(TOMORROW);
      const secondSwitch = actions.selectDate(LATER);
      later.resolve(availabilityOf(LATER, [rohlik(3)]));
      tomorrow.resolve(availabilityOf(TOMORROW, [rohlik(5)]));
      await Promise.all([firstSwitch, secondSwitch]);

      expect(state.selectedDate.value).toBe(LATER);
      expect(state.availability.value?.date).toBe(LATER);
      expect(api.getAvailability.mock.calls[0][1]?.aborted).toBe(true);
   });
});

describe('placeOrder', () => {
   it('empties the cart, shows the confirmation and uses a new key for the next order', async () => {
      const { api, state, actions } = await loadPageWithCart();
      api.placeOrder.mockResolvedValue(PLACED);

      await actions.placeOrder(CUSTOMER);

      expect(state.cart.value).toEqual({});
      expect(state.checkout.value).toMatchObject({
         stage: 'done',
         order: PLACED,
         lines: [{ product: rohlik(5), quantity: 2 }],
      });

      // The same order placed on purpose a second time is a second order.
      actions.changeQuantity('rohlik', 1);
      actions.changeQuantity('rohlik', 1);
      await actions.placeOrder(CUSTOMER);

      const [[first], [second]] = api.placeOrder.mock.calls;
      expect(second.lines).toEqual(first.lines);
      expect(second.clientKey).not.toBe(first.clientKey);
   });

   it('leaves the cart alone when no answer came, so the retry is the same order with the same key', async () => {
      const { api, state, actions } = await loadPageWithCart(2);
      // The order did reach the server and took the last two rolls.
      api.getAvailability.mockResolvedValue(availabilityOf(TOMORROW, [rohlik(0)]));
      api.placeOrder.mockRejectedValueOnce(new ApiError(NO_ANSWER)).mockResolvedValueOnce(PLACED);

      await expect(actions.placeOrder(CUSTOMER)).rejects.toThrow(NO_ANSWER);

      expect(api.getAvailability).toHaveBeenCalledTimes(1);
      expect(state.cart.value).toEqual({ rohlik: 2 });

      await actions.placeOrder(CUSTOMER);

      const [[first], [retry]] = api.placeOrder.mock.calls;
      expect(retry).toEqual(first);
      // What the server accepts as a key (`CLIENT_KEY_PATTERN` in pb_hooks/lib/domain/orders.js).
      expect(first.clientKey).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
      expect(state.checkout.value?.stage).toBe('done');
   });

   it('treats an exception that is not an ApiError as an unknown outcome, worded generically', async () => {
      const { api, state, actions } = await loadPageWithCart();
      api.placeOrder.mockRejectedValueOnce(new TypeError('x is not a function'));

      await expect(actions.placeOrder(CUSTOMER)).rejects.toThrow(GENERIC_ERROR_MESSAGE);

      expect(api.getAvailability).toHaveBeenCalledTimes(1);
      expect(state.cart.value).toEqual({ rohlik: 2 });
   });

   it('reports a refusal at once, refreshes the stock, and sends the changed cart with a new key', async () => {
      const { api, state, actions } = await loadPageWithCart();
      const refresh = deferred<Availability>();
      api.getAvailability.mockReturnValueOnce(refresh.promise);
      api.placeOrder
         .mockRejectedValueOnce(new ApiError(REFUSAL, {}, 400))
         .mockResolvedValueOnce(PLACED);

      // Rejects while the refresh is still on its way.
      await expect(actions.placeOrder(CUSTOMER)).rejects.toThrow(REFUSAL);
      expect(api.getAvailability).toHaveBeenCalledTimes(2);

      refresh.resolve(availabilityOf(TOMORROW, [rohlik(1)]));
      await vi.waitFor(() => expect(state.cart.value).toEqual({ rohlik: 1 }));

      await actions.placeOrder(CUSTOMER);

      const [[first], [second]] = api.placeOrder.mock.calls;
      expect(second.lines).toEqual([{ productId: 'rohlik', quantity: 1 }]);
      expect(second.clientKey).not.toBe(first.clientKey);
   });

   it('gives up a key the server reports as used by a different order', async () => {
      const { api, actions } = await loadPageWithCart();
      api.placeOrder
         .mockRejectedValueOnce(new ApiError('Objednávka se mezitím změnila.', {}, 422))
         .mockResolvedValueOnce(PLACED);

      await expect(actions.placeOrder(CUSTOMER)).rejects.toThrow();
      await actions.placeOrder(CUSTOMER);

      const [[first], [second]] = api.placeOrder.mock.calls;
      expect(second.lines).toEqual(first.lines);
      expect(second.clientKey).not.toBe(first.clientKey);
   });

   it('reuses the key for the same order after a reload, without storing the customer', async () => {
      const { storage, items } = createFakeStorage();
      const beforeReload = await loadPageWithCart(5, storage);
      beforeReload.api.placeOrder.mockRejectedValueOnce(new ApiError(NO_ANSWER));
      await expect(beforeReload.actions.placeOrder(CUSTOMER)).rejects.toThrow(NO_ANSWER);

      const stored = [...items.values()].join();
      expect(stored).not.toContain(CUSTOMER.customerName);
      expect(stored).not.toContain(CUSTOMER.phone);

      const afterReload = await loadPageWithCart(5, storage);
      afterReload.api.placeOrder.mockResolvedValueOnce(PLACED);
      await afterReload.actions.placeOrder(CUSTOMER);

      expect(afterReload.api.placeOrder.mock.calls[0][0]).toEqual(
         beforeReload.api.placeOrder.mock.calls[0][0],
      );
      expect(items.size).toBe(0);
   });
});

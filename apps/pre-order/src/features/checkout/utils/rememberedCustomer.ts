/**
 * Kept in the customer's own browser, and only when they tick "Zapamatovat si mě příště":
 * storing on the device needs their request.
 */

const STORAGE_KEY = 'pre-order:customer';

export type RememberedCustomer = {
   customerName: string;
   phone: string;
   email: string;
};

export const readRememberedCustomer = (): RememberedCustomer | null => {
   try {
      const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
      if (
         value &&
         typeof value === 'object' &&
         'customerName' in value &&
         'phone' in value &&
         'email' in value &&
         typeof value.customerName === 'string' &&
         typeof value.phone === 'string' &&
         typeof value.email === 'string'
      ) {
         return { customerName: value.customerName, phone: value.phone, email: value.email };
      }
   } catch {
      // Unavailable storage or a damaged value: act as if nothing was remembered.
   }
   return null;
};

export const rememberCustomer = (customer: RememberedCustomer) => {
   try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customer));
   } catch {
      // Unavailable storage: the order itself is unaffected.
   }
};

export const forgetCustomer = () => {
   try {
      localStorage.removeItem(STORAGE_KEY);
   } catch {
      // Unavailable storage: nothing was stored.
   }
};

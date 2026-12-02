import { isObject } from '../utils/isObject';

export const GENERIC_ERROR_MESSAGE = 'Něco se nepovedlo. Zkuste to prosím znovu.';

/**
 * `status` is null when the server gave no answer (offline, timeout) or the caller does not
 * pass it: it is then unknown whether the request took effect.
 */
export class ApiError extends Error {
   readonly fieldErrors: Record<string, string>;
   readonly status: number | null;

   constructor(
      message: string,
      fieldErrors: Record<string, string> = {},
      status: number | null = null,
   ) {
      super(message);
      this.fieldErrors = fieldErrors;
      this.status = status;
   }
}

/** PocketBase's validation error shape `{ field: { code, message } }` → `{ field: message }`. */
export const toFieldErrors = (data: unknown): Record<string, string> =>
   Object.fromEntries(
      Object.entries(isObject(data) ? data : {}).flatMap(([field, value]) =>
         isObject(value) && typeof value.message === 'string' ? [[field, value.message]] : [],
      ),
   );

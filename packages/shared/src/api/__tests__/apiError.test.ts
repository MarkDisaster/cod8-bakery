import { describe, expect, it } from 'vitest';

import { toFieldErrors } from '../apiError';

describe('toFieldErrors', () => {
   it('keeps the message of each field', () => {
      const data = {
         phone: { code: 'validation_invalid_phone', message: 'Neplatné číslo.' },
         email: { code: 'validation_required', message: 'Vyplňte e-mail.' },
      };
      expect(toFieldErrors(data)).toEqual({ phone: 'Neplatné číslo.', email: 'Vyplňte e-mail.' });
   });

   it('skips entries without a message and data that is not an object', () => {
      expect(toFieldErrors({ phone: { code: 'x' }, email: 'text', note: null })).toEqual({});
      expect(toFieldErrors(undefined)).toEqual({});
      expect(toFieldErrors('error')).toEqual({});
   });
});

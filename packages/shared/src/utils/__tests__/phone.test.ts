import { describe, expect, it } from 'vitest';

import { normalizePhone } from '../../../../../pocketbase/pb_hooks/lib/domain/orders.js';
import { PHONE_PATTERN } from '../phone';

const SAMPLES = [
   '600123456',
   '600 123 456',
   '+420 600-123-456',
   '00420600123456',
   '+421 905 123 456',
   '(+420) 600.123/456',
   '123',
   '60012345',
   '6001234567',
   '+12345678',
   '+1234567890123456',
   'abc 600 123 456',
   '',
];

describe('phone pattern of the forms', () => {
   it('accepts exactly the numbers the server accepts', () => {
      // The same compilation browsers use for the `pattern` attribute.
      const regex = new RegExp(`^(?:${PHONE_PATTERN})$`, 'v');
      for (const sample of SAMPLES) {
         expect(regex.test(sample), sample).toBe(normalizePhone(sample) !== null);
      }
   });
});

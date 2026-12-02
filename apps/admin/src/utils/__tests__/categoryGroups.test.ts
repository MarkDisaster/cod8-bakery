import { describe, expect, it } from 'vitest';

import { OTHER_CATEGORY } from '@/constants/categories';
import { groupConsecutiveByCategory } from '@/utils/categoryGroups';

describe('groupConsecutiveByCategory', () => {
   it('starts a new group whenever the category changes', () => {
      const items = [
         { name: 'Žitný chléb', category: 'Chléb' },
         { name: 'Kmínový chléb', category: 'Chléb' },
         { name: 'Rohlík', category: 'Pečivo' },
      ];
      expect(groupConsecutiveByCategory(items)).toEqual([
         { category: 'Chléb', items: items.slice(0, 2) },
         { category: 'Pečivo', items: items.slice(2) },
      ]);
   });

   it('puts items without a category under "Ostatní"', () => {
      const items = [{ name: 'Koláč', category: '' }];
      expect(groupConsecutiveByCategory(items)).toEqual([{ category: OTHER_CATEGORY, items }]);
   });
});

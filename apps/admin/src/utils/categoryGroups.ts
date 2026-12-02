import { OTHER_CATEGORY } from '@/constants/categories';

export type CategoryGroup<T> = {
   category: string;
   items: T[];
};

/**
 * Splits a list sorted by category into runs of the same category. An item without a category
 * goes under "Ostatní".
 */
export const groupConsecutiveByCategory = <T extends { category: string }>(
   items: T[],
): Array<CategoryGroup<T>> => {
   const groups: Array<CategoryGroup<T>> = [];
   let current: CategoryGroup<T> | undefined;
   for (const item of items) {
      const category = item.category || OTHER_CATEGORY;
      if (current?.category !== category) {
         current = { category, items: [] };
         groups.push(current);
      }
      current.items.push(item);
   }
   return groups;
};

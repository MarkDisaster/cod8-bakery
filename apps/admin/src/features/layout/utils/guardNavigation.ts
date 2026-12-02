import { confirmDiscard } from '@/hooks/useUnsavedChanges';

/**
 * The router navigates from a click listener on `window` that cannot be cancelled with
 * `preventDefault`, so a declined navigation must not reach it at all.
 *
 * @returns whether the navigation goes ahead.
 */
export const guardNavigation = (event: MouseEvent, url: string, currentPath: string): boolean => {
   if (url !== currentPath && !confirmDiscard()) {
      event.preventDefault();
      event.stopPropagation();
      return false;
   }
   return true;
};

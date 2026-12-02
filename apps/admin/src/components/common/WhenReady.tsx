import type { ComponentChildren } from 'preact';

import { Notice } from '@/components/ui/Notice';
import type { AsyncState } from '@/hooks/useAsync';
import { errorMessage } from '@/utils/errors';

export type WhenReadyProps<T> = {
   state: AsyncState<T>;
   /** What to show for the loaded data; without it only loading and failure are shown. */
   children?: (data: T) => ComponentChildren;
};

/** Shows the data once it has loaded; until then a loading line, on failure the error. */
export const WhenReady = <T,>({ state, children }: WhenReadyProps<T>) => {
   if (state.status === 'loading') {
      return (
         <p class="muted" aria-busy="true">
            Načítám…
         </p>
      );
   }
   if (state.status === 'error') {
      return <Notice variant="error">{errorMessage(state.error)}</Notice>;
   }
   return <>{children?.(state.data)}</>;
};

import { useCallback, useEffect, useState } from 'preact/hooks';

export type AsyncState<T> =
   | { status: 'loading'; data: null; error: null }
   | { status: 'ready'; data: T; error: null }
   | { status: 'error'; data: null; error: unknown };

export type AsyncResource<T> = AsyncState<T> & {
   reload: () => void;
};

/**
 * Runs `load` whenever it changes or `reload` is called; callers memoize it with `useCallback`
 * over what it reads (the date…). A response that arrives after a newer load started is
 * dropped, so a slow request can't overwrite a newer one.
 */
export const useAsync = <T>(load: () => Promise<T>): AsyncResource<T> => {
   const [state, setState] = useState<AsyncState<T>>({
      status: 'loading',
      data: null,
      error: null,
   });
   const [loadCount, setLoadCount] = useState(0);
   const reload = useCallback(() => setLoadCount((count) => count + 1), []);

   useEffect(() => {
      let isCurrent = true;
      setState({ status: 'loading', data: null, error: null });
      load().then(
         (data) => isCurrent && setState({ status: 'ready', data, error: null }),
         (error: unknown) => isCurrent && setState({ status: 'error', data: null, error }),
      );
      return () => {
         isCurrent = false;
      };
   }, [load, loadCount]);

   return { ...state, reload };
};

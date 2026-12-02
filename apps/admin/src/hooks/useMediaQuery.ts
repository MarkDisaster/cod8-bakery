import { useEffect, useState } from 'preact/hooks';

export const useMediaQuery = (query: string): boolean => {
   const [matches, setMatches] = useState(() => window.matchMedia(query).matches);

   useEffect(() => {
      const list = window.matchMedia(query);
      const update = () => setMatches(list.matches);
      update();
      list.addEventListener('change', update);
      return () => list.removeEventListener('change', update);
   }, [query]);

   return matches;
};

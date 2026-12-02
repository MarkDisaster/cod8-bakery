import { useEffect, useState } from 'preact/hooks';

import { authApi } from '@/api/endpoints/auth';
import { pb } from '@/api/pocketbase';

/**
 * Follows the SDK's auth store: signing in, signing out and a request rejected with 401 all
 * change it.
 */
export const useSession = () => {
   const [isSignedIn, setIsSignedIn] = useState(() => pb.authStore.isValid);

   useEffect(() => {
      const stopListening = pb.authStore.onChange((token) => setIsSignedIn(Boolean(token)));
      void authApi.refreshSession();
      return stopListening;
   }, []);

   return isSignedIn;
};

import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { isSessionExpired } from '../shared/api';
import { sessionQueryKey } from '../features/auth/use-auth';

/**
 * A page 401 is a session boundary, not a transient read error. Invalidate the
 * session query once and let the existing session gate own the redirect; never
 * auto-retry a write or show a global toast here.
 */
function onCacheError(error: unknown) {
  if (isSessionExpired(error)) {
    void queryClient.invalidateQueries({ queryKey: sessionQueryKey });
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onCacheError }),
  mutationCache: new MutationCache({ onError: onCacheError }),
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
    mutations: { retry: false },
  },
});

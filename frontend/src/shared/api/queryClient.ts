import { MutationCache, QueryClient } from "@tanstack/react-query";
import { onSessionChange, sessionState } from "@/shared/auth/session";

/**
 * TanStack Query's client. Every query is refreshed after any change, so the
 * side menu's counts, the tables and the dashboard never show stale figures.
 */
export function createQueryClient() {
  const client: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: 0,
      },
      mutations: { retry: false },
    },
    mutationCache: new MutationCache({
      onSettled: (_data, _error, _variables, _context, mutation) => {
        if (mutation.meta?.refresh === false) return;
        const keep = mutation.meta?.keep;
        if (!keep) return client.invalidateQueries();
        // A deleted record's own queries would only answer 404.
        return client.invalidateQueries({
          predicate: (query) => !keep.every((part, index) => query.queryKey[index] === part),
        });
      },
    }),
  });
  return client;
}

/**
 * Empties the cache whenever the session ends, by signing out here or in another
 * tab or by running out, so the next person sees nothing of the last one's
 * screens. Returns the function that stops it.
 */
export function clearOnSignOut(client: QueryClient) {
  let signedIn = sessionState().session !== null;
  return onSessionChange(() => {
    const now = sessionState().session !== null;
    if (signedIn && !now) client.clear();
    signedIn = now;
  });
}

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: {
      /** `false` when the mutation refreshes the queries itself. */
      refresh?: boolean;
      /** A query key prefix left alone, such as a deleted record's `["deals", 12]`. */
      keep?: readonly unknown[];
    };
  }
}

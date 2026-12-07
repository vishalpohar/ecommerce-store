import {QueryClient} from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // Data stays fresh for 60s before background refetch
      gcTime: 5 * 60 * 1000, // Unused cache entries stay in memory for 5m
      retry: 1, // Avoid aggressive retries on 401/404/429
      refetchOnWindowFocus: false, // Prevents surprise refetches while switching windows in dev
    },
  },
});
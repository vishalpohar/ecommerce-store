import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // Data stays fresh for 60s before background refetch
      gcTime: 5 * 60 * 1000, // Unused cache entries stay in memory for 5m
      retry: (failureCount, error) => {
        const status = error?.response?.status;

        if ([401, 403, 404, 429].includes(status)) {
          return false;
        }

        return failureCount < 2;
      }, // Avoid aggressive retries on 401/404/429
      refetchOnWindowFocus: false, // Prevents surprise refetches while switching windows in dev
    },
  },
});

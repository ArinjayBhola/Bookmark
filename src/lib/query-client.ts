import { QueryClient } from "@tanstack/react-query";

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000, // 5 minutes stale time for ultra-fast navigation
        gcTime: 30 * 60 * 1000, // 30 minutes garbage collection time
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined = undefined;

export function getQueryClient() {
  if (typeof window === "undefined") {
    return makeQueryClient();
  } else {
    if (!browserQueryClient) browserQueryClient = makeQueryClient();
    return browserQueryClient;
  }
}

// Invalidate discovery data without refetching unrelated weather, GPX, or gear.
export function invalidateDiscoveryQueries(client: QueryClient) {
  return Promise.all(
    [
      ["discoveries"],
      ["discoveries-search"],
      ["active-dossier-map"],
      ["discovery"],
      ["nearby"],
      ["exploration-stats"],
    ].map((queryKey) => client.invalidateQueries({ queryKey })),
  );
}

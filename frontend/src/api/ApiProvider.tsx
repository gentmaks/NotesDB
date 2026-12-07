import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { NotesDbApi } from "./client";
import { isApiError } from "./errors";
import { createApi } from "./index";

const ApiContext = createContext<NotesDbApi | null>(null);

/** The API implementation in use. Components normally use the hooks in ./hooks.ts instead. */
export function useApi(): NotesDbApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error("useApi must be used inside <ApiProvider>.");
  return api;
}

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Not found, not allowed and not signed in will not change on retry.
        retry: (failureCount, error) => !(isApiError(error) && error.status >= 400 && error.status < 500) && failureCount < 1,
      },
    },
  });
}

/** Provides the API implementation and the request cache. Pass `api` in tests to inject a fake. */
export function ApiProvider({ api, children }: { api?: NotesDbApi; children: ReactNode }) {
  const [instance] = useState(() => api ?? createApi());
  const [queryClient] = useState(makeQueryClient);
  return (
    <ApiContext.Provider value={instance}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ApiContext.Provider>
  );
}

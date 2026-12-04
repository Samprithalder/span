"use client";

import {
  QueryClient,
  QueryClientProvider,
  QueryCache,
  MutationCache,
} from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { toast } from "@/hooks/use-toast";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes
            gcTime: 1000 * 60 * 30, // 30 minutes
            retry: 1,
            refetchOnWindowFocus: false,
            refetchOnReconnect: true,
          },
          mutations: {
            retry: 0,
          },
        },
        queryCache: new QueryCache({
          onError: (error) => {
            console.error("Query error:", error);
          },
        }),
        mutationCache: new MutationCache({
          onError: (error, _variables, _context, mutation) => {
            // Show toast for mutation errors unless handled locally
            const meta = mutation.options?.meta as Record<string, unknown> | undefined;
            const showErrorToast = meta ? meta['showErrorToast'] : undefined;
            const showError = showErrorToast !== false;
            if (showError) {
              toast({
                variant: "error",
                title: "Something went wrong",
                description:
                  error instanceof Error
                    ? error.message
                    : "An unexpected error occurred",
              });
            }
          },
        }),
      })
  );

  // Persist query client in development for React DevTools
  useEffect(() => {
    if (process.env.NODE_ENV === "development") {
      (window as Window & { __QUERY_CLIENT__?: QueryClient }).__QUERY_CLIENT__ = queryClient;
    }
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { HTTP_STATUS, ROUTE_BUILDERS, ROUTES } from '@/constants';
import { ApiError, onUnauthorized } from '@/utils/errors';

const QUERY_STALE_TIME_MS = 30_000;
const TOOLTIP_DELAY_MS = 300;
// Auth and not-found errors won't change on retry; transient ones get one more try.
const NON_RETRYABLE_STATUSES: number[] = [
  HTTP_STATUS.UNAUTHORIZED,
  HTTP_STATUS.FORBIDDEN,
  HTTP_STATUS.NOT_FOUND,
];

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: QUERY_STALE_TIME_MS,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) =>
          !(error instanceof ApiError && NON_RETRYABLE_STATUSES.includes(error.status)) &&
          failureCount < 1,
      },
    },
  });
}

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  const [queryClient] = useState(makeQueryClient);

  useEffect(() => {
    const unsubscribe = onUnauthorized(() => {
      // Expired session: drop every cached query (another person may use this
      // device next), then hard-navigate so no in-memory state survives.
      queryClient.clear();
      const next = window.location.pathname + window.location.search;
      window.location.assign(ROUTE_BUILDERS.withNext(ROUTES.login, next));
    });
    return () => {
      unsubscribe();
    };
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={TOOLTIP_DELAY_MS}>
        {children}
        <Toaster position="bottom-right" richColors closeButton />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

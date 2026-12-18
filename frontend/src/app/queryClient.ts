import { QueryClient } from '@tanstack/react-query';
import { HttpError } from '../shared/http/httpClient';

const MAX_RETRIES = 2;

/** Client errors (4xx) will not fix themselves: retry only network and server errors. */
export const shouldRetry = (failureCount: number, error: unknown): boolean =>
  !(error instanceof HttpError && error.status >= 400 && error.status < 500) && failureCount < MAX_RETRIES;

/**
 * Server state cache. Catalogue data is fresh for 30 s (stock changes), kept 5 min in memory,
 * and refetched in the background when the user comes back to the tab.
 */
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, gcTime: 5 * 60_000, retry: shouldRetry, refetchOnWindowFocus: true },
    },
  });

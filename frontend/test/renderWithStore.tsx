import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { makeStore, type RootState } from '../src/app/store';

/** Fresh cache per test, no retries so errors show at once. */
export const createTestQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });

export const renderWithStore = (
  ui: ReactElement,
  preloadedState?: Partial<RootState>,
  queryClient: QueryClient = createTestQueryClient(),
) => {
  const store = makeStore(preloadedState);
  return {
    store,
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <Provider store={store}>{ui}</Provider>
      </QueryClientProvider>,
    ),
  };
};

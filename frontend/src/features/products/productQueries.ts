import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
  useInfiniteQuery,
  useQuery,
  type QueryClient,
} from '@tanstack/react-query';
import type { CatalogFilters } from './catalogFilters';
import { productsApi } from './productsApi';

/** Hierarchical keys: invalidating ['products'] refreshes every list at once. */
export const productKeys = {
  all: ['products'] as const,
  lists: () => [...productKeys.all, 'list'] as const,
  list: (filters: CatalogFilters) => [...productKeys.lists(), filters] as const,
  categories: () => [...productKeys.all, 'categories'] as const,
};

export const catalogQuery = (filters: CatalogFilters) =>
  infiniteQueryOptions({
    queryKey: productKeys.list(filters),
    queryFn: ({ pageParam, signal }) => productsApi.search(filters, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });

export const categoriesQuery = () =>
  queryOptions({
    queryKey: productKeys.categories(),
    queryFn: ({ signal }) => productsApi.categories(signal),
    staleTime: 5 * 60_000,
  });

/** Infinite catalogue. Keeps showing the previous results while new filters load (no flicker). */
export const useCatalog = (filters: CatalogFilters) =>
  useInfiniteQuery({ ...catalogQuery(filters), placeholderData: keepPreviousData });

export const useCategories = () => useQuery(categoriesQuery());

/** After a payment the stock changed: refetch every catalogue view. */
export const refreshCatalog = (client: QueryClient) =>
  client.invalidateQueries({ queryKey: productKeys.all });

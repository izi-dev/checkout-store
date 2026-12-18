import { getJson } from '../../shared/http/httpClient';
import { toApiParams, type CatalogFilters } from './catalogFilters';
import type { Category, Product, ProductPage } from './product';

export const productsApi = {
  search: (filters: CatalogFilters, page: number, signal?: AbortSignal): Promise<ProductPage> =>
    getJson<ProductPage>(`/products?${toApiParams(filters, page).toString()}`, { signal }),
  get: (id: string, signal?: AbortSignal): Promise<Product> =>
    getJson<Product>(`/products/${encodeURIComponent(id)}`, { signal }),
  categories: (signal?: AbortSignal): Promise<Category[]> => getJson<Category[]>('/categories', { signal }),
};

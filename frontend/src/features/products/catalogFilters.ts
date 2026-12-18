import type { CategorySlug } from './product';

export const SORTS = [
  { value: 'featured', label: 'Destacados' },
  { value: 'price_asc', label: 'Menor precio' },
  { value: 'price_desc', label: 'Mayor precio' },
  { value: 'rating', label: 'Mejor calificados' },
  { value: 'name', label: 'Nombre (A-Z)' },
] as const;
export type SortOption = (typeof SORTS)[number]['value'];

/** Price ranges in pesos; the API works in cents. */
export const PRICE_RANGES = [
  { value: 'lt100', label: 'Hasta $100.000', short: 'Hasta 100 mil', min: undefined, max: 100_000 },
  { value: '100-300', label: '$100.000 a $300.000', short: '100 – 300 mil', min: 100_000, max: 300_000 },
  { value: '300-600', label: '$300.000 a $600.000', short: '300 – 600 mil', min: 300_000, max: 600_000 },
  { value: 'gt600', label: 'Más de $600.000', short: 'Más de 600 mil', min: 600_000, max: undefined },
] as const;
export type PriceRange = (typeof PRICE_RANGES)[number]['value'];

export const CATEGORY_SLUGS: readonly CategorySlug[] = [
  'audio',
  'wearables',
  'computacion',
  'hogar',
  'gaming',
  'fotografia',
];

export interface CatalogFilters {
  search: string;
  category: CategorySlug | null;
  price: PriceRange | null;
  inStock: boolean;
  sort: SortOption;
}

export const DEFAULT_FILTERS: CatalogFilters = {
  search: '',
  category: null,
  price: null,
  inStock: false,
  sort: 'featured',
};

export const PAGE_SIZE = 12;

const oneOf = <T extends string>(values: readonly T[], value: string | null): T | null =>
  value !== null && (values as readonly string[]).includes(value) ? (value as T) : null;

/** URL is the source of truth for filters: shareable links, back button and refresh keep them. */
export const filtersFromSearch = (search: string): CatalogFilters => {
  const params = new URLSearchParams(search);
  return {
    search: (params.get('q') ?? '').slice(0, 80),
    category: oneOf(CATEGORY_SLUGS, params.get('categoria')),
    price: oneOf(
      PRICE_RANGES.map((range) => range.value),
      params.get('precio'),
    ),
    inStock: params.get('disponibles') === '1',
    sort:
      oneOf(
        SORTS.map((sort) => sort.value),
        params.get('orden'),
      ) ?? 'featured',
  };
};

export const filtersToSearch = (filters: CatalogFilters): string => {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set('q', filters.search.trim());
  if (filters.category) params.set('categoria', filters.category);
  if (filters.price) params.set('precio', filters.price);
  if (filters.inStock) params.set('disponibles', '1');
  if (filters.sort !== 'featured') params.set('orden', filters.sort);
  const query = params.toString();
  return query ? `?${query}` : '';
};

/** Query string for GET /api/products. */
export const toApiParams = (filters: CatalogFilters, page: number): URLSearchParams => {
  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), sort: filters.sort });
  if (filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.category) params.set('category', filters.category);
  const range = PRICE_RANGES.find((option) => option.value === filters.price);
  if (range?.min !== undefined) params.set('minPrice', String(range.min * 100));
  if (range?.max !== undefined) params.set('maxPrice', String(range.max * 100));
  if (filters.inStock) params.set('inStock', 'true');
  return params;
};

export const activeFilterCount = (filters: CatalogFilters): number =>
  [filters.search.trim() !== '', filters.category !== null, filters.price !== null, filters.inStock].filter(
    Boolean,
  ).length;

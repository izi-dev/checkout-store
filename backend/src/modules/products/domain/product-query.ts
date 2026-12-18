import { DomainError, validationError } from '../../../shared/domain/domain-error.js';
import { err, ok, Result } from '../../../shared/domain/result.js';
import type { CategorySlug } from './category.js';
import { categoryName } from './category.js';
import type { Product } from './product.js';

export const PRODUCT_SORTS = ['featured', 'price_asc', 'price_desc', 'rating', 'name'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const MAX_PAGE_SIZE = 48;

/** Catalogue search criteria. Prices are in cents, like everything else. */
export interface ProductQuery {
  readonly search?: string;
  readonly category?: CategorySlug;
  readonly minPriceInCents?: number;
  readonly maxPriceInCents?: number;
  readonly inStockOnly?: boolean;
  readonly sort: ProductSort;
  readonly page: number;
  readonly pageSize: number;
}

export interface ProductPage {
  readonly items: Product[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
}

export const DEFAULT_PRODUCT_QUERY: ProductQuery = { sort: 'featured', page: 1, pageSize: 12 };

export const validateProductQuery = (query: ProductQuery): Result<ProductQuery, DomainError> => {
  const { minPriceInCents: min, maxPriceInCents: max } = query;
  if (min !== undefined && max !== undefined && min > max) {
    return err(validationError('minPrice cannot be greater than maxPrice'));
  }
  if (query.page < 1 || query.pageSize < 1 || query.pageSize > MAX_PAGE_SIZE) {
    return err(validationError(`page must be >= 1 and pageSize between 1 and ${MAX_PAGE_SIZE}`));
  }
  return ok({ ...query, search: normalizeSearch(query.search ?? '') || undefined });
};

/** Lowercase, no accents, single spaces: "Audífonos  PRO" -> "audifonos pro". */
export const normalizeSearch = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** Text a product is found by: name, brand, category and description. */
export const searchableText = (product: Pick<Product, 'name' | 'brand' | 'category' | 'description'>) =>
  normalizeSearch(
    `${product.name} ${product.brand} ${categoryName(product.category)} ${product.description}`,
  );

/** Reference implementation of the query, used by in-memory adapters. The SQL adapter mirrors it. */
export const applyProductQuery = (products: readonly Product[], query: ProductQuery): ProductPage => {
  const terms = query.search ? query.search.split(' ') : [];
  const filtered = products.filter(
    (product) =>
      terms.every((term) => searchableText(product).includes(term)) &&
      (!query.category || product.category === query.category) &&
      (query.minPriceInCents === undefined || product.priceInCents >= query.minPriceInCents) &&
      (query.maxPriceInCents === undefined || product.priceInCents <= query.maxPriceInCents) &&
      (!query.inStockOnly || product.stock > 0),
  );
  const sorted = [...filtered].sort(COMPARATORS[query.sort]);
  const start = (query.page - 1) * query.pageSize;
  return {
    items: sorted.slice(start, start + query.pageSize),
    total: filtered.length,
    page: query.page,
    pageSize: query.pageSize,
  };
};

const byName = (a: Product, b: Product) => a.name.localeCompare(b.name, 'es');

const COMPARATORS: Record<ProductSort, (a: Product, b: Product) => number> = {
  // Available first, then best rated.
  featured: (a, b) => Number(b.stock > 0) - Number(a.stock > 0) || b.rating - a.rating || byName(a, b),
  price_asc: (a, b) => a.priceInCents - b.priceInCents || byName(a, b),
  price_desc: (a, b) => b.priceInCents - a.priceInCents || byName(a, b),
  rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount || byName(a, b),
  name: byName,
};

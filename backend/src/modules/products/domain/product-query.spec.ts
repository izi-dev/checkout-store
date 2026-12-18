import { aProduct } from '../../../../test/support/product.fixture.js';
import { categoryName } from './category.js';
import type { ProductQuery } from './product-query.js';
import {
  applyProductQuery,
  DEFAULT_PRODUCT_QUERY,
  normalizeSearch,
  searchableText,
  validateProductQuery,
} from './product-query.js';

const catalogue = [
  aProduct({
    id: 'a',
    name: 'Audífonos Pulse',
    category: 'audio',
    priceInCents: 300,
    rating: 4.6,
    reviewCount: 10,
  }),
  aProduct({
    id: 'b',
    name: 'Parlante Wave',
    category: 'audio',
    priceInCents: 100,
    rating: 4.6,
    reviewCount: 50,
  }),
  aProduct({ id: 'c', name: 'Reloj Orbit', category: 'wearables', priceInCents: 200, rating: 4.9, stock: 0 }),
  aProduct({
    id: 'd',
    name: 'Teclado Forge',
    category: 'computacion',
    brand: 'Keyon',
    priceInCents: 400,
    rating: 3,
  }),
];
const query = (overrides: Partial<ProductQuery> = {}): ProductQuery => ({
  ...DEFAULT_PRODUCT_QUERY,
  ...overrides,
});
const ids = (overrides: Partial<ProductQuery> = {}) =>
  applyProductQuery(catalogue, query(overrides)).items.map((product) => product.id);

describe('product query', () => {
  it('normalizes search text: no accents, lowercase, single spaces', () => {
    expect(normalizeSearch('  Audífonos   PRO ñandú ')).toBe('audifonos pro nandu');
    expect(searchableText(catalogue[3])).toContain(normalizeSearch(categoryName('computacion')));
  });

  it('validates price range and page size, and normalizes the search', () => {
    expect(validateProductQuery(query({ minPriceInCents: 5, maxPriceInCents: 1 }))).toMatchObject({
      ok: false,
      error: { kind: 'VALIDATION' },
    });
    expect(validateProductQuery(query({ pageSize: 49 }))).toMatchObject({ ok: false });
    expect(validateProductQuery(query({ page: 0 }))).toMatchObject({ ok: false });
    expect(validateProductQuery(query({ search: ' AUDÍFONOS ' }))).toMatchObject({
      ok: true,
      value: { search: 'audifonos' },
    });
    expect(validateProductQuery(query({ search: '   ' }))).toMatchObject({
      ok: true,
      value: { search: undefined },
    });
  });

  it('finds every word in name, brand, category or description, accent insensitive', () => {
    expect(ids({ search: 'audifonos' })).toEqual(['a']);
    expect(ids({ search: 'keyon teclado' })).toEqual(['d']);
    expect(ids({ search: 'computacion' })).toEqual(['d']);
    expect(ids({ search: 'teclado wave' })).toEqual([]);
  });

  it('filters by category, price range and stock', () => {
    expect(ids({ category: 'audio' }).sort()).toEqual(['a', 'b']);
    expect(ids({ minPriceInCents: 150, maxPriceInCents: 300 }).sort()).toEqual(['a', 'c']);
    expect(ids({ inStockOnly: true })).not.toContain('c');
  });

  it('sorts featured (available first, then rating), by price, rating and name', () => {
    expect(ids()).toEqual(['a', 'b', 'd', 'c']);
    expect(ids({ sort: 'price_asc' })).toEqual(['b', 'c', 'a', 'd']);
    expect(ids({ sort: 'price_desc' })).toEqual(['d', 'a', 'c', 'b']);
    expect(ids({ sort: 'rating' })).toEqual(['c', 'b', 'a', 'd']);
    expect(ids({ sort: 'name' })).toEqual(['a', 'b', 'c', 'd']);
  });

  it('paginates and reports the total', () => {
    expect(applyProductQuery(catalogue, query({ sort: 'name', page: 2, pageSize: 3 }))).toMatchObject({
      items: [{ id: 'd' }],
      total: 4,
      page: 2,
      pageSize: 3,
    });
  });
});

import {
  activeFilterCount,
  DEFAULT_FILTERS,
  filtersFromSearch,
  filtersToSearch,
  toApiParams,
} from './catalogFilters';
import { discountPercent } from './product';

describe('catalog filters', () => {
  it('reads filters from the URL, ignoring unknown values', () => {
    expect(filtersFromSearch('')).toEqual(DEFAULT_FILTERS);
    expect(
      filtersFromSearch('?q=pulse&categoria=audio&precio=100-300&disponibles=1&orden=price_asc'),
    ).toEqual({ search: 'pulse', category: 'audio', price: '100-300', inStock: true, sort: 'price_asc' });
    expect(filtersFromSearch('?categoria=toys&precio=free&orden=random&disponibles=yes')).toEqual(
      DEFAULT_FILTERS,
    );
    expect(filtersFromSearch(`?q=${'x'.repeat(100)}`).search).toHaveLength(80);
  });

  it('writes only the non default filters to the URL', () => {
    expect(filtersToSearch(DEFAULT_FILTERS)).toBe('');
    expect(
      filtersToSearch({ ...DEFAULT_FILTERS, search: '  reloj ', category: 'wearables', inStock: true }),
    ).toBe('?q=reloj&categoria=wearables&disponibles=1');
    const all = {
      search: 'a',
      category: 'audio' as const,
      price: 'gt600' as const,
      inStock: true,
      sort: 'rating' as const,
    };
    expect(filtersFromSearch(filtersToSearch(all))).toEqual(all);
  });

  it('builds the API query in cents', () => {
    expect(Object.fromEntries(toApiParams(DEFAULT_FILTERS, 1))).toEqual({
      page: '1',
      pageSize: '12',
      sort: 'featured',
    });
    expect(
      Object.fromEntries(
        toApiParams(
          { search: ' audio ', category: 'audio', price: '100-300', inStock: true, sort: 'price_desc' },
          2,
        ),
      ),
    ).toEqual({
      page: '2',
      pageSize: '12',
      sort: 'price_desc',
      search: 'audio',
      category: 'audio',
      minPrice: '10000000',
      maxPrice: '30000000',
      inStock: 'true',
    });
    expect(toApiParams({ ...DEFAULT_FILTERS, price: 'lt100' }, 1).has('minPrice')).toBe(false);
    expect(toApiParams({ ...DEFAULT_FILTERS, price: 'gt600' }, 1).has('maxPrice')).toBe(false);
  });

  it('counts active filters (sort is not a filter)', () => {
    expect(activeFilterCount({ ...DEFAULT_FILTERS, sort: 'rating' })).toBe(0);
    expect(
      activeFilterCount({ search: 'x', category: 'audio', price: 'lt100', inStock: true, sort: 'name' }),
    ).toBe(4);
  });

  it('computes the discount only for real sales', () => {
    expect(discountPercent({ priceInCents: 18_990_000, compareAtPriceInCents: 22_990_000 })).toBe(17);
    expect(discountPercent({ priceInCents: 100, compareAtPriceInCents: null })).toBeNull();
    expect(discountPercent({ priceInCents: 100, compareAtPriceInCents: 100 })).toBeNull();
  });
});

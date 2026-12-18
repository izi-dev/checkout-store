import { aProductPage, jsonResponse } from '../../../test/fixtures';
import { DEFAULT_FILTERS } from './catalogFilters';
import { productsApi } from './productsApi';

describe('productsApi', () => {
  it('searches GET /api/products with filters and page', async () => {
    global.fetch = jest.fn().mockResolvedValue(jsonResponse(aProductPage([])));
    await expect(productsApi.search({ ...DEFAULT_FILTERS, category: 'audio' }, 2)).resolves.toMatchObject({
      total: 0,
    });
    expect(global.fetch).toHaveBeenCalledWith(
      'http://api.test/api/products?page=2&pageSize=12&sort=featured&category=audio',
      expect.anything(),
    );
  });

  it('gets a product by id and the categories', async () => {
    global.fetch = jest.fn().mockResolvedValue(jsonResponse({}));
    await productsApi.get('a b');
    expect(global.fetch).toHaveBeenCalledWith('http://api.test/api/products/a%20b', expect.anything());
    await productsApi.categories();
    expect(global.fetch).toHaveBeenLastCalledWith('http://api.test/api/categories', expect.anything());
  });
});

import { jsonResponse } from '../../../test/fixtures';
import { productsApi } from './productsApi';

describe('productsApi', () => {
  it('lists products from GET /api/products', async () => {
    global.fetch = jest.fn().mockResolvedValue(jsonResponse([]));
    await expect(productsApi.list()).resolves.toEqual([]);
    expect(global.fetch).toHaveBeenCalledWith('http://api.test/api/products', expect.anything());
  });
});

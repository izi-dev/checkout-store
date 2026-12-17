import { makeStore } from '../../app/store';
import { aProduct } from '../../../test/fixtures';
import { productsApi } from './productsApi';
import { loadProducts } from './productsSlice';

describe('productsSlice', () => {
  afterEach(() => jest.restoreAllMocks());

  it('stores products when loading succeeds', async () => {
    jest.spyOn(productsApi, 'list').mockResolvedValue([aProduct()]);
    const store = makeStore();

    const pending = store.dispatch(loadProducts());
    expect(store.getState().products.status).toBe('loading');
    await pending;

    expect(store.getState().products).toEqual({
      items: [aProduct()],
      status: 'succeeded',
      error: null,
    });
  });

  it('stores the error message when loading fails', async () => {
    jest.spyOn(productsApi, 'list').mockRejectedValue(new Error('API caída'));
    const store = makeStore();
    await store.dispatch(loadProducts());
    expect(store.getState().products).toMatchObject({ status: 'failed', error: 'API caída' });
  });

  it('uses a default message when the error has none', async () => {
    jest.spyOn(productsApi, 'list').mockRejectedValue({});
    const store = makeStore();
    await store.dispatch(loadProducts());
    expect(store.getState().products.error).toBe('No pudimos cargar los productos');
  });
});

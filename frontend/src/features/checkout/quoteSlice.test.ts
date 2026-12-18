import { makeStore } from '../../app/store';
import { HttpError } from '../../shared/http/httpClient';
import { aQuote, jsonResponse } from '../../../test/fixtures';
import type { Quote } from './quote';
import { quoteApi } from './quoteApi';
import { loadQuote, quoteKey } from './quoteSlice';

const cart = (quantity = 1) => [{ productId: 'p-1', quantity }];

describe('quote', () => {
  afterEach(() => jest.restoreAllMocks());

  it('quoteApi posts the cart (ids and quantities only) to /api/quotes', async () => {
    global.fetch = jest.fn().mockResolvedValue(jsonResponse(aQuote()));
    await expect(quoteApi.get(cart(2))).resolves.toEqual(aQuote());
    expect(global.fetch).toHaveBeenCalledWith(
      'http://api.test/api/quotes',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ items: cart(2) }) }),
    );
  });

  it('keys a cart by its lines, whatever their order', () => {
    expect(
      quoteKey([
        { productId: 'b', quantity: 1 },
        { productId: 'a', quantity: 2 },
      ]),
    ).toBe(
      quoteKey([
        { productId: 'a', quantity: 2 },
        { productId: 'b', quantity: 1 },
      ]),
    );
  });

  it('stores the quote for the requested cart', async () => {
    jest.spyOn(quoteApi, 'get').mockResolvedValue(aQuote());
    const store = makeStore();
    const pending = store.dispatch(loadQuote(cart(1)));
    expect(store.getState().quote).toMatchObject({ status: 'loading', key: 'p-1:1' });
    await pending;
    expect(store.getState().quote).toMatchObject({ status: 'succeeded', data: aQuote() });
  });

  it('keeps the HTTP status of failures', async () => {
    jest.spyOn(quoteApi, 'get').mockRejectedValue(new HttpError(409, 'Only 1 unit(s)'));
    const store = makeStore();
    await store.dispatch(loadQuote(cart(2)));
    expect(store.getState().quote).toMatchObject({
      status: 'failed',
      error: { status: 409, message: 'Only 1 unit(s)' },
    });
  });

  it('handles network and unknown errors', async () => {
    jest.spyOn(quoteApi, 'get').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const store = makeStore();
    await store.dispatch(loadQuote(cart(1)));
    expect(store.getState().quote.error).toEqual({ status: null, message: 'Failed to fetch' });

    jest.spyOn(quoteApi, 'get').mockRejectedValueOnce('boom');
    await store.dispatch(loadQuote(cart(1)));
    expect(store.getState().quote.error).toEqual({ status: null, message: 'Unknown error' });
  });

  it('ignores stale responses from a previous request', async () => {
    let resolveFirst: (quote: Quote) => void = () => {};
    let rejectFirst: (error: Error) => void = () => {};
    jest
      .spyOn(quoteApi, 'get')
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFirst = resolve)))
      .mockImplementationOnce(() => new Promise((_r, reject) => (rejectFirst = reject)))
      .mockResolvedValueOnce(aQuote({ itemCount: 3 }));
    const store = makeStore();

    const first = store.dispatch(loadQuote(cart(1)));
    const second = store.dispatch(loadQuote(cart(2)));
    await store.dispatch(loadQuote(cart(3)));
    resolveFirst(aQuote());
    rejectFirst(new Error('late'));
    await Promise.all([first, second]);

    expect(store.getState().quote).toMatchObject({
      status: 'succeeded',
      key: 'p-1:3',
      data: { itemCount: 3 },
    });
  });
});

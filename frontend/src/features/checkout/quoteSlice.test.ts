import { makeStore } from '../../app/store';
import { HttpError } from '../../shared/http/httpClient';
import { aQuote, jsonResponse } from '../../../test/fixtures';
import type { Quote } from './quote';
import { quoteApi } from './quoteApi';
import { loadQuote } from './quoteSlice';

describe('quote', () => {
  afterEach(() => jest.restoreAllMocks());

  it('quoteApi calls GET /api/quotes with the query string', async () => {
    global.fetch = jest.fn().mockResolvedValue(jsonResponse(aQuote()));
    await expect(quoteApi.get('p-1', 2)).resolves.toEqual(aQuote());
    expect(global.fetch).toHaveBeenCalledWith(
      'http://api.test/api/quotes?productId=p-1&quantity=2',
      expect.anything(),
    );
  });

  it('stores the quote for the requested product and quantity', async () => {
    jest.spyOn(quoteApi, 'get').mockResolvedValue(aQuote());
    const store = makeStore();
    const pending = store.dispatch(loadQuote({ productId: 'p-1', quantity: 1 }));
    expect(store.getState().quote).toMatchObject({ status: 'loading', key: 'p-1:1' });
    await pending;
    expect(store.getState().quote).toMatchObject({ status: 'succeeded', data: aQuote() });
  });

  it('keeps the HTTP status of failures', async () => {
    jest.spyOn(quoteApi, 'get').mockRejectedValue(new HttpError(409, 'Only 1 unit(s)'));
    const store = makeStore();
    await store.dispatch(loadQuote({ productId: 'p-1', quantity: 2 }));
    expect(store.getState().quote).toMatchObject({
      status: 'failed',
      error: { status: 409, message: 'Only 1 unit(s)' },
    });
  });

  it('handles network and unknown errors', async () => {
    jest.spyOn(quoteApi, 'get').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const store = makeStore();
    await store.dispatch(loadQuote({ productId: 'p-1', quantity: 1 }));
    expect(store.getState().quote.error).toEqual({ status: null, message: 'Failed to fetch' });

    jest.spyOn(quoteApi, 'get').mockRejectedValueOnce('boom');
    await store.dispatch(loadQuote({ productId: 'p-1', quantity: 1 }));
    expect(store.getState().quote.error).toEqual({ status: null, message: 'Unknown error' });
  });

  it('ignores stale responses from a previous request', async () => {
    let resolveFirst: (quote: Quote) => void = () => {};
    let rejectFirst: (error: Error) => void = () => {};
    jest
      .spyOn(quoteApi, 'get')
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFirst = resolve)))
      .mockImplementationOnce(() => new Promise((_r, reject) => (rejectFirst = reject)))
      .mockResolvedValueOnce(aQuote({ quantity: 3 }));
    const store = makeStore();

    const first = store.dispatch(loadQuote({ productId: 'p-1', quantity: 1 }));
    const second = store.dispatch(loadQuote({ productId: 'p-1', quantity: 2 }));
    await store.dispatch(loadQuote({ productId: 'p-1', quantity: 3 }));
    resolveFirst(aQuote());
    rejectFirst(new Error('late'));
    await Promise.all([first, second]);

    expect(store.getState().quote).toMatchObject({
      status: 'succeeded',
      key: 'p-1:3',
      data: { quantity: 3 },
    });
  });
});

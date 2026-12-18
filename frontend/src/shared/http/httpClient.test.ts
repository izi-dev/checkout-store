import { jsonResponse } from '../../../test/fixtures';
import { getJson, HttpError, postJson } from './httpClient';

describe('getJson', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

  it('requests the API base url and parses JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse([{ id: 1 }]));
    await expect(getJson('/products')).resolves.toEqual([{ id: 1 }]);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/api/products',
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    );
  });

  it('throws HttpError with the API message', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: 'Product not found' }, { status: 404 }));
    await expect(getJson('/products/x')).rejects.toEqual(new HttpError(404, 'Product not found'));
  });

  it('joins validation messages', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: ['a', 'b'] }, { status: 400 }));
    await expect(getJson('/x')).rejects.toThrow('a, b');
  });

  it('falls back to statusText when the body has no message or is not JSON', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 500, statusText: 'Server Error' }));
    await expect(getJson('/x')).rejects.toThrow('Server Error');

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      json: async () => {
        throw new SyntaxError('not json');
      },
    });
    await expect(getJson('/x')).rejects.toThrow('Bad Gateway');
  });

  it('posts JSON with extra headers', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: 't-1' }, { status: 201 }));
    await expect(postJson('/transactions', { a: 1 }, { 'Idempotency-Key': 'k' })).resolves.toEqual({
      id: 't-1',
    });
    expect(fetchMock).toHaveBeenCalledWith('http://api.test/api/transactions', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'Idempotency-Key': 'k' },
      body: '{"a":1}',
    });
  });
});

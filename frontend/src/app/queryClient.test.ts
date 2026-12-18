import { HttpError } from '../shared/http/httpClient';
import { createQueryClient, shouldRetry } from './queryClient';

describe('query client', () => {
  it('retries network and server errors twice, never client errors', () => {
    expect(shouldRetry(0, new Error('network'))).toBe(true);
    expect(shouldRetry(1, new HttpError(503, 'down'))).toBe(true);
    expect(shouldRetry(2, new HttpError(503, 'down'))).toBe(false);
    expect(shouldRetry(0, new HttpError(404, 'missing'))).toBe(false);
    expect(shouldRetry(0, new HttpError(400, 'bad'))).toBe(false);
  });

  it('caches server state with sensible defaults', () => {
    const queries = createQueryClient().getDefaultOptions().queries;
    expect(queries).toMatchObject({ staleTime: 30_000, gcTime: 300_000, refetchOnWindowFocus: true });
  });
});

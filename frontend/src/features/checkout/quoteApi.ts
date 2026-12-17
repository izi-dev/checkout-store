import { getJson } from '../../shared/http/httpClient';
import type { Quote } from './quote';

export const quoteApi = {
  get: (productId: string, quantity: number): Promise<Quote> =>
    getJson<Quote>(`/quotes?${new URLSearchParams({ productId, quantity: String(quantity) })}`),
};

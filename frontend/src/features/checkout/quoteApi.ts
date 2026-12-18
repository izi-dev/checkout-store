import { postJson } from '../../shared/http/httpClient';
import type { OrderItem, Quote } from './quote';

export const quoteApi = {
  /** Prices the cart. A POST because the cart travels in the body; it changes nothing on the server. */
  get: (items: readonly OrderItem[]): Promise<Quote> => postJson<Quote>('/quotes', { items }),
};

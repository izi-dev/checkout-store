import { getJson } from '../../shared/http/httpClient';
import type { Product } from './product';

export const productsApi = {
  list: (): Promise<Product[]> => getJson<Product[]>('/products'),
};

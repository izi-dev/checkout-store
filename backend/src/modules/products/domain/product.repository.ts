import type { CategorySlug } from './category.js';
import type { Product } from './product.js';
import type { ProductPage, ProductQuery } from './product-query.js';

/** Output port: the domain only knows this contract, never the database. */
export interface ProductRepository {
  search(query: ProductQuery): Promise<ProductPage>;
  findById(id: string): Promise<Product | null>;
  findByIds(ids: readonly string[]): Promise<Product[]>;
  countByCategory(): Promise<Map<CategorySlug, number>>;
}

export const PRODUCT_REPOSITORY = Symbol('PRODUCT_REPOSITORY');

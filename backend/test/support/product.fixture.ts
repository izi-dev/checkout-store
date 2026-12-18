import type { CategorySlug } from '../../src/modules/products/domain/category.js';
import { Product } from '../../src/modules/products/domain/product.js';
import type { ProductPage, ProductQuery } from '../../src/modules/products/domain/product-query.js';
import { applyProductQuery } from '../../src/modules/products/domain/product-query.js';
import { ProductRepository } from '../../src/modules/products/domain/product.repository.js';

export const aProduct = (overrides: Partial<Product> = {}): Product => ({
  id: '7f1e5c9a-3b2d-4c8e-9a1f-2d3e4f5a6b7c',
  name: 'Test product',
  description: 'A product for tests',
  category: 'audio',
  brand: 'Testco',
  priceInCents: 1_000_000,
  compareAtPriceInCents: null,
  currency: 'COP',
  stock: 5,
  imageUrl: '/images/products/test.svg',
  rating: 4.5,
  reviewCount: 10,
  ...overrides,
});

export const countCategories = (products: Iterable<Product>): Map<CategorySlug, number> => {
  const counts = new Map<CategorySlug, number>();
  for (const product of products) counts.set(product.category, (counts.get(product.category) ?? 0) + 1);
  return counts;
};

/** In-memory adapter for the ProductRepository port. */
export class InMemoryProductRepository implements ProductRepository {
  constructor(private readonly items: Product[] = []) {}

  async search(query: ProductQuery): Promise<ProductPage> {
    return applyProductQuery(this.items, query);
  }

  async findById(id: string): Promise<Product | null> {
    return this.items.find((item) => item.id === id) ?? null;
  }

  async findByIds(ids: readonly string[]): Promise<Product[]> {
    return this.items.filter((item) => ids.includes(item.id));
  }

  async countByCategory(): Promise<Map<CategorySlug, number>> {
    return countCategories(this.items);
  }
}

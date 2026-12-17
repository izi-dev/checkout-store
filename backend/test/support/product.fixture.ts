import { Product } from '../../src/modules/products/domain/product.js';
import { ProductRepository } from '../../src/modules/products/domain/product.repository.js';

export const aProduct = (overrides: Partial<Product> = {}): Product => ({
  id: '7f1e5c9a-3b2d-4c8e-9a1f-2d3e4f5a6b7c',
  name: 'Test product',
  description: 'A product for tests',
  priceInCents: 1_000_000,
  currency: 'COP',
  stock: 5,
  imageUrl: '/images/products/test.svg',
  ...overrides,
});

/** In-memory adapter for the ProductRepository port. */
export class InMemoryProductRepository implements ProductRepository {
  constructor(private readonly items: Product[] = []) {}

  async findAll(): Promise<Product[]> {
    return [...this.items];
  }

  async findById(id: string): Promise<Product | null> {
    return this.items.find((item) => item.id === id) ?? null;
  }
}

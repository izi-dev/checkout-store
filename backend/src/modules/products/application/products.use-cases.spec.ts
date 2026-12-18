import { aProduct, InMemoryProductRepository } from '../../../../test/support/product.fixture.js';
import { DEFAULT_PRODUCT_QUERY } from '../domain/product-query.js';
import { GetProductUseCase } from './get-product.use-case.js';
import { ListCategoriesUseCase } from './list-categories.use-case.js';
import { ListProductsUseCase } from './list-products.use-case.js';

describe('Products use cases', () => {
  const product = aProduct();
  const repository = new InMemoryProductRepository([product, aProduct({ id: 'w', category: 'wearables' })]);

  it('ListProducts returns a page of products on the success track', async () => {
    const result = await new ListProductsUseCase(repository).execute({
      ...DEFAULT_PRODUCT_QUERY,
      category: 'audio',
    });
    expect(result).toEqual({ ok: true, value: { items: [product], total: 1, page: 1, pageSize: 12 } });
  });

  it('ListProducts rejects invalid queries on the failure track', async () => {
    const result = await new ListProductsUseCase(repository).execute({
      ...DEFAULT_PRODUCT_QUERY,
      minPriceInCents: 10,
      maxPriceInCents: 1,
    });
    expect(result).toMatchObject({ ok: false, error: { kind: 'VALIDATION' } });
  });

  it('ListCategories returns every category with its count, including empty ones', async () => {
    const categories = await new ListCategoriesUseCase(repository).execute();
    expect(categories).toHaveLength(6);
    expect(categories[0]).toEqual({ slug: 'audio', name: 'Audio', productCount: 1 });
    expect(categories.find((category) => category.slug === 'gaming')?.productCount).toBe(0);
  });

  it('GetProduct returns the product when it exists', async () => {
    const result = await new GetProductUseCase(repository).execute(product.id);
    expect(result).toEqual({ ok: true, value: product });
  });

  it('GetProduct returns NOT_FOUND when it does not exist', async () => {
    const result = await new GetProductUseCase(repository).execute('missing');
    expect(result).toEqual({ ok: false, error: { kind: 'NOT_FOUND', message: 'Product missing not found' } });
  });
});

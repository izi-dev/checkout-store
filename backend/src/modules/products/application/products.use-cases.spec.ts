import { aProduct, InMemoryProductRepository } from '../../../../test/support/product.fixture.js';
import { GetProductUseCase } from './get-product.use-case.js';
import { ListProductsUseCase } from './list-products.use-case.js';

describe('Products use cases', () => {
  const product = aProduct();
  const repository = new InMemoryProductRepository([product]);

  it('ListProducts returns every product on the success track', async () => {
    const result = await new ListProductsUseCase(repository).execute();
    expect(result).toEqual({ ok: true, value: [product] });
  });

  it('GetProduct returns the product when it exists', async () => {
    const result = await new GetProductUseCase(repository).execute(product.id);
    expect(result).toEqual({ ok: true, value: product });
  });

  it('GetProduct returns NOT_FOUND when it does not exist', async () => {
    const result = await new GetProductUseCase(repository).execute('missing');
    expect(result).toEqual({
      ok: false,
      error: { kind: 'NOT_FOUND', message: 'Product missing not found' },
    });
  });
});

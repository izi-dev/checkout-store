import { aProduct, InMemoryProductRepository } from '../../../../test/support/product.fixture.js';
import { GetQuoteUseCase } from './get-quote.use-case.js';

describe('GetQuoteUseCase', () => {
  const product = aProduct({ priceInCents: 1_000_000, stock: 2 });
  const useCase = new GetQuoteUseCase(new InMemoryProductRepository([product]), {
    baseFeeInCents: 100,
    deliveryFeeInCents: 200,
  });

  it('quotes an existing product', async () => {
    const result = await useCase.execute({ productId: product.id, quantity: 1 });
    expect(result).toMatchObject({ ok: true, value: { totalInCents: 1_000_300 } });
  });

  it('returns NOT_FOUND for an unknown product (and skips the calculation)', async () => {
    const result = await useCase.execute({ productId: 'missing', quantity: 1 });
    expect(result).toEqual({
      ok: false,
      error: { kind: 'NOT_FOUND', message: 'Product missing not found' },
    });
  });

  it('propagates stock conflicts from the domain', async () => {
    const result = await useCase.execute({ productId: product.id, quantity: 3 });
    expect(result).toMatchObject({ ok: false, error: { kind: 'CONFLICT' } });
  });
});

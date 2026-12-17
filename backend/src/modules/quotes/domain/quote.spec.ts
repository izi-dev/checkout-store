import { aProduct } from '../../../../test/support/product.fixture.js';
import { calculateQuote } from './quote.js';

describe('calculateQuote', () => {
  const fees = { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 };
  const product = aProduct({ priceInCents: 18_990_000, stock: 5 });

  it('adds product amount, base fee and delivery fee', () => {
    expect(calculateQuote(product, 2, fees)).toEqual({
      ok: true,
      value: {
        productId: product.id,
        quantity: 2,
        currency: 'COP',
        unitPriceInCents: 18_990_000,
        productAmountInCents: 37_980_000,
        baseFeeInCents: 300_000,
        deliveryFeeInCents: 1_000_000,
        totalInCents: 39_280_000,
      },
    });
  });

  it.each([0, -1, 1.5])('rejects quantity %p as a validation error', (quantity) => {
    expect(calculateQuote(product, quantity, fees)).toEqual({
      ok: false,
      error: { kind: 'VALIDATION', message: 'Quantity must be a positive integer' },
    });
  });

  it('returns a conflict when there is not enough stock', () => {
    expect(calculateQuote(product, 6, fees)).toEqual({
      ok: false,
      error: { kind: 'CONFLICT', message: 'Only 5 unit(s) of Test product available' },
    });
  });
});

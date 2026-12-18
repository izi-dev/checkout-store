import { aProduct } from '../../../../test/support/product.fixture.js';
import { calculateQuote, mergeLines } from './quote.js';

describe('calculateQuote (cart)', () => {
  const fees = { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 };
  const pulse = aProduct({ id: 'a', name: 'Pulse', priceInCents: 18_990_000, stock: 5 });
  const wave = aProduct({ id: 'b', name: 'Wave', priceInCents: 12_900_000, stock: 2 });
  const products = [pulse, wave];

  it('prices every line and charges the fees once per order', () => {
    expect(
      calculateQuote(
        products,
        [
          { productId: 'a', quantity: 2 },
          { productId: 'b', quantity: 1 },
        ],
        fees,
      ),
    ).toEqual({
      ok: true,
      value: {
        lines: [
          {
            productId: 'a',
            productName: 'Pulse',
            quantity: 2,
            unitPriceInCents: 18_990_000,
            amountInCents: 37_980_000,
          },
          {
            productId: 'b',
            productName: 'Wave',
            quantity: 1,
            unitPriceInCents: 12_900_000,
            amountInCents: 12_900_000,
          },
        ],
        itemCount: 3,
        currency: 'COP',
        productAmountInCents: 50_880_000,
        baseFeeInCents: 300_000,
        deliveryFeeInCents: 1_000_000,
        totalInCents: 52_180_000,
      },
    });
  });

  it('merges repeated products into one line', () => {
    expect(
      mergeLines([
        { productId: 'a', quantity: 1 },
        { productId: 'b', quantity: 1 },
        { productId: 'a', quantity: 2 },
      ]),
    ).toEqual([
      { productId: 'a', quantity: 3 },
      { productId: 'b', quantity: 1 },
    ]);
    const merged = calculateQuote(
      products,
      [
        { productId: 'b', quantity: 1 },
        { productId: 'b', quantity: 1 },
      ],
      fees,
    );
    expect(merged).toMatchObject({ ok: true, value: { lines: [{ productId: 'b', quantity: 2 }] } });
  });

  it.each([0, -1, 1.5])('rejects quantity %p as a validation error', (quantity) => {
    expect(calculateQuote(products, [{ productId: 'a', quantity }], fees)).toEqual({
      ok: false,
      error: { kind: 'VALIDATION', message: 'Quantity must be a positive integer' },
    });
  });

  it('rejects empty carts, too many lines and too many units', () => {
    expect(calculateQuote(products, [], fees)).toMatchObject({ ok: false, error: { kind: 'VALIDATION' } });
    const many = Array.from({ length: 21 }, (_, index) => ({ productId: `p${index}`, quantity: 1 }));
    expect(calculateQuote(products, many, fees)).toMatchObject({
      ok: false,
      error: { message: 'An order can have at most 20 different products' },
    });
    expect(
      calculateQuote(
        products,
        [
          { productId: 'a', quantity: 60 },
          { productId: 'a', quantity: 41 },
        ],
        fees,
      ),
    ).toMatchObject({ ok: false, error: { message: 'At most 100 units per product' } });
  });

  it('returns NOT_FOUND for an unknown product and CONFLICT for short stock', () => {
    expect(calculateQuote(products, [{ productId: 'zzz', quantity: 1 }], fees)).toEqual({
      ok: false,
      error: { kind: 'NOT_FOUND', message: 'Product zzz not found' },
    });
    expect(
      calculateQuote(
        products,
        [
          { productId: 'a', quantity: 1 },
          { productId: 'b', quantity: 3 },
        ],
        fees,
      ),
    ).toEqual({ ok: false, error: { kind: 'CONFLICT', message: 'Only 2 unit(s) of Wave available' } });
  });

  it('does not mix currencies in one order', () => {
    const usd = aProduct({ id: 'c', currency: 'USD' });
    expect(
      calculateQuote(
        [pulse, usd],
        [
          { productId: 'a', quantity: 1 },
          { productId: 'c', quantity: 1 },
        ],
        fees,
      ),
    ).toMatchObject({ ok: false, error: { kind: 'VALIDATION' } });
  });
});

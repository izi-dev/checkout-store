import { aProduct } from '../../../../test/support/product.fixture.js';
import { isAvailable } from './product.js';

describe('isAvailable', () => {
  it('is true when there is enough stock', () => {
    expect(isAvailable(aProduct({ stock: 2 }))).toBe(true);
    expect(isAvailable(aProduct({ stock: 2 }), 2)).toBe(true);
  });

  it('is false when stock is not enough or quantity is invalid', () => {
    expect(isAvailable(aProduct({ stock: 0 }))).toBe(false);
    expect(isAvailable(aProduct({ stock: 2 }), 3)).toBe(false);
    expect(isAvailable(aProduct({ stock: 2 }), 0)).toBe(false);
    expect(isAvailable(aProduct({ stock: 2 }), 1.5)).toBe(false);
  });
});

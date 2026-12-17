import { conflict, DomainError, validationError } from '../../../shared/domain/domain-error.js';
import { err, flatMap, map, ok, Result } from '../../../shared/domain/result.js';
import { isAvailable, Product } from '../../products/domain/product.js';

/** Fees charged on every order, in cents. */
export interface FeePolicy {
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
}

export const FEE_POLICY = Symbol('FEE_POLICY');

export interface Quote {
  readonly productId: string;
  readonly quantity: number;
  readonly currency: string;
  readonly unitPriceInCents: number;
  readonly productAmountInCents: number;
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
}

const validateQuantity = (quantity: number): Result<number, DomainError> =>
  Number.isInteger(quantity) && quantity > 0
    ? ok(quantity)
    : err(validationError('Quantity must be a positive integer'));

const ensureStock = (product: Product, quantity: number): Result<number, DomainError> =>
  isAvailable(product, quantity)
    ? ok(quantity)
    : err(conflict(`Only ${product.stock} unit(s) of ${product.name} available`));

/**
 * Single source of truth for what the customer pays. The backend always
 * recalculates it, so the amount can't be tampered with from the browser.
 */
export const calculateQuote = (
  product: Product,
  quantity: number,
  fees: FeePolicy,
): Result<Quote, DomainError> =>
  map(
    flatMap(validateQuantity(quantity), (valid) => ensureStock(product, valid)),
    (valid) => {
      const productAmountInCents = product.priceInCents * valid;
      return {
        productId: product.id,
        quantity: valid,
        currency: product.currency,
        unitPriceInCents: product.priceInCents,
        productAmountInCents,
        baseFeeInCents: fees.baseFeeInCents,
        deliveryFeeInCents: fees.deliveryFeeInCents,
        totalInCents: productAmountInCents + fees.baseFeeInCents + fees.deliveryFeeInCents,
      };
    },
  );

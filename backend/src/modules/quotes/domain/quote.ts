import { conflict, DomainError, notFound, validationError } from '../../../shared/domain/domain-error.js';
import { err, ok, Result } from '../../../shared/domain/result.js';
import { isAvailable, Product } from '../../products/domain/product.js';

/** Fees charged on every order, in cents. */
export interface FeePolicy {
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
}

export const FEE_POLICY = Symbol('FEE_POLICY');

export const MAX_ORDER_LINES = 20;
export const MAX_LINE_QUANTITY = 100;

/** What the customer asks for: a product and how many. */
export interface OrderLineRequest {
  readonly productId: string;
  readonly quantity: number;
}

export interface QuoteLine {
  readonly productId: string;
  readonly productName: string;
  readonly quantity: number;
  readonly unitPriceInCents: number;
  readonly amountInCents: number;
}

export interface Quote {
  readonly lines: QuoteLine[];
  readonly itemCount: number;
  readonly currency: string;
  readonly productAmountInCents: number;
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
}

/** Same product twice in the request becomes one line with the quantities added up. */
export const mergeLines = (lines: readonly OrderLineRequest[]): OrderLineRequest[] => {
  const merged = new Map<string, number>();
  for (const line of lines) merged.set(line.productId, (merged.get(line.productId) ?? 0) + line.quantity);
  return [...merged].map(([productId, quantity]) => ({ productId, quantity }));
};

export const validateOrderLines = (
  lines: readonly OrderLineRequest[],
): Result<OrderLineRequest[], DomainError> => {
  if (lines.length === 0) return err(validationError('The order has no products'));
  if (lines.some((line) => !Number.isInteger(line.quantity) || line.quantity < 1)) {
    return err(validationError('Quantity must be a positive integer'));
  }
  const merged = mergeLines(lines);
  if (merged.length > MAX_ORDER_LINES) {
    return err(validationError(`An order can have at most ${MAX_ORDER_LINES} different products`));
  }
  if (merged.some((line) => line.quantity > MAX_LINE_QUANTITY)) {
    return err(validationError(`At most ${MAX_LINE_QUANTITY} units per product`));
  }
  return ok(merged);
};

const priceLine = (product: Product | undefined, line: OrderLineRequest): Result<QuoteLine, DomainError> => {
  if (!product) return err(notFound(`Product ${line.productId} not found`));
  if (!isAvailable(product, line.quantity)) {
    return err(conflict(`Only ${product.stock} unit(s) of ${product.name} available`));
  }
  return ok({
    productId: product.id,
    productName: product.name,
    quantity: line.quantity,
    unitPriceInCents: product.priceInCents,
    amountInCents: product.priceInCents * line.quantity,
  });
};

/**
 * Single source of truth for what the customer pays. The backend always
 * recalculates it, so the amount can't be tampered with from the browser.
 * Fees are charged once per order, not per product.
 */
export const calculateQuote = (
  products: readonly Product[],
  requested: readonly OrderLineRequest[],
  fees: FeePolicy,
): Result<Quote, DomainError> => {
  const valid = validateOrderLines(requested);
  if (!valid.ok) return valid;

  const byId = new Map(products.map((product) => [product.id, product]));
  const lines: QuoteLine[] = [];
  for (const line of valid.value) {
    const priced = priceLine(byId.get(line.productId), line);
    if (!priced.ok) return priced;
    lines.push(priced.value);
  }

  const currencies = new Set(lines.map((line) => byId.get(line.productId)!.currency));
  if (currencies.size > 1) return err(validationError('All products must use the same currency'));

  const productAmountInCents = lines.reduce((sum, line) => sum + line.amountInCents, 0);
  return ok({
    lines,
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    currency: [...currencies][0],
    productAmountInCents,
    baseFeeInCents: fees.baseFeeInCents,
    deliveryFeeInCents: fees.deliveryFeeInCents,
    totalInCents: productAmountInCents + fees.baseFeeInCents + fees.deliveryFeeInCents,
  });
};

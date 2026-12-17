export interface Product {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Amount in the smallest currency unit (cents) to avoid floating point errors. */
  readonly priceInCents: number;
  readonly currency: string;
  readonly stock: number;
  readonly imageUrl: string;
}

export const isAvailable = (product: Product, quantity = 1): boolean =>
  Number.isInteger(quantity) && quantity > 0 && product.stock >= quantity;

import type { CategorySlug } from './category.js';

export interface Product {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: CategorySlug;
  readonly brand: string;
  /** Amount in the smallest currency unit (cents) to avoid floating point errors. */
  readonly priceInCents: number;
  /** Previous price, when the product is on sale. */
  readonly compareAtPriceInCents: number | null;
  readonly currency: string;
  readonly stock: number;
  readonly imageUrl: string;
  /** Average rating from 0 to 5, one decimal. */
  readonly rating: number;
  readonly reviewCount: number;
}

export const isAvailable = (product: Product, quantity = 1): boolean =>
  Number.isInteger(quantity) && quantity > 0 && product.stock >= quantity;

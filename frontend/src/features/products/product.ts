export type CategorySlug = 'audio' | 'wearables' | 'computacion' | 'hogar' | 'gaming' | 'fotografia';

export interface Product {
  id: string;
  name: string;
  description: string;
  category: CategorySlug;
  brand: string;
  priceInCents: number;
  /** Previous price when the product is on sale. */
  compareAtPriceInCents: number | null;
  currency: string;
  stock: number;
  imageUrl: string;
  rating: number;
  reviewCount: number;
}

export interface Category {
  slug: CategorySlug;
  name: string;
  productCount: number;
}

export interface ProductPage {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const LOW_STOCK_THRESHOLD = 3;

/** Whole percentage off, or null when the product is not on sale. */
export const discountPercent = (product: Pick<Product, 'priceInCents' | 'compareAtPriceInCents'>) =>
  product.compareAtPriceInCents && product.compareAtPriceInCents > product.priceInCents
    ? Math.round((1 - product.priceInCents / product.compareAtPriceInCents) * 100)
    : null;

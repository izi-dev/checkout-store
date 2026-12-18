export const CATEGORIES = [
  { slug: 'audio', name: 'Audio' },
  { slug: 'wearables', name: 'Wearables' },
  { slug: 'computacion', name: 'Computación' },
  { slug: 'hogar', name: 'Hogar inteligente' },
  { slug: 'gaming', name: 'Gaming' },
  { slug: 'fotografia', name: 'Fotografía' },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]['slug'];

export const CATEGORY_SLUGS: readonly CategorySlug[] = CATEGORIES.map((category) => category.slug);

export const categoryName = (slug: CategorySlug): string =>
  CATEGORIES.find((category) => category.slug === slug)!.name;

export interface CategorySummary {
  readonly slug: CategorySlug;
  readonly name: string;
  readonly productCount: number;
}

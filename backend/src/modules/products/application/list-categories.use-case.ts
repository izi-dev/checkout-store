import { Inject, Injectable } from '@nestjs/common';
import type { CategorySummary } from '../domain/category.js';
import { CATEGORIES } from '../domain/category.js';
import type { ProductRepository } from '../domain/product.repository.js';
import { PRODUCT_REPOSITORY } from '../domain/product.repository.js';

/** Every category with its product count (zero included), in a stable order. */
@Injectable()
export class ListCategoriesUseCase {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(): Promise<CategorySummary[]> {
    const counts = await this.products.countByCategory();
    return CATEGORIES.map(({ slug, name }) => ({ slug, name, productCount: counts.get(slug) ?? 0 }));
  }
}

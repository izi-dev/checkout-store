import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/domain/domain-error.js';
import { flatMapAsync, ok, Result } from '../../../shared/domain/result.js';
import type { ProductPage, ProductQuery } from '../domain/product-query.js';
import { validateProductQuery } from '../domain/product-query.js';
import type { ProductRepository } from '../domain/product.repository.js';
import { PRODUCT_REPOSITORY } from '../domain/product.repository.js';

/** Searches, filters, sorts and paginates the catalogue. */
@Injectable()
export class ListProductsUseCase {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  execute(query: ProductQuery): Promise<Result<ProductPage, DomainError>> {
    return flatMapAsync(validateProductQuery(query), async (valid) => ok(await this.products.search(valid)));
  }
}

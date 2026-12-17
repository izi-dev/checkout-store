import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/domain/domain-error.js';
import { ok, Result } from '../../../shared/domain/result.js';
import { Product } from '../domain/product.js';
import type { ProductRepository } from '../domain/product.repository.js';
import { PRODUCT_REPOSITORY } from '../domain/product.repository.js';

@Injectable()
export class ListProductsUseCase {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(): Promise<Result<Product[], DomainError>> {
    return ok(await this.products.findAll());
  }
}

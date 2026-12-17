import { Inject, Injectable } from '@nestjs/common';
import { DomainError, notFound } from '../../../shared/domain/domain-error.js';
import { fromNullable, Result } from '../../../shared/domain/result.js';
import { Product } from '../domain/product.js';
import type { ProductRepository } from '../domain/product.repository.js';
import { PRODUCT_REPOSITORY } from '../domain/product.repository.js';

@Injectable()
export class GetProductUseCase {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(id: string): Promise<Result<Product, DomainError>> {
    const product = await this.products.findById(id);
    return fromNullable(product, () => notFound(`Product ${id} not found`));
  }
}

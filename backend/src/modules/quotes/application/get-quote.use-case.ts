import { Inject, Injectable } from '@nestjs/common';
import { DomainError, notFound } from '../../../shared/domain/domain-error.js';
import { flatMap, fromNullable, Result } from '../../../shared/domain/result.js';
import type { ProductRepository } from '../../products/domain/product.repository.js';
import { PRODUCT_REPOSITORY } from '../../products/domain/product.repository.js';
import type { FeePolicy, Quote } from '../domain/quote.js';
import { calculateQuote, FEE_POLICY } from '../domain/quote.js';

export interface GetQuoteCommand {
  productId: string;
  quantity: number;
}

@Injectable()
export class GetQuoteUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
    @Inject(FEE_POLICY) private readonly fees: FeePolicy,
  ) {}

  async execute({ productId, quantity }: GetQuoteCommand): Promise<Result<Quote, DomainError>> {
    const product = await this.products.findById(productId);
    return flatMap(
      fromNullable(product, () => notFound(`Product ${productId} not found`)),
      (found) => calculateQuote(found, quantity, this.fees),
    );
  }
}

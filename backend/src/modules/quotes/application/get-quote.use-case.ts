import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/domain/domain-error.js';
import { Result } from '../../../shared/domain/result.js';
import type { ProductRepository } from '../../products/domain/product.repository.js';
import { PRODUCT_REPOSITORY } from '../../products/domain/product.repository.js';
import type { FeePolicy, OrderLineRequest, Quote } from '../domain/quote.js';
import { calculateQuote, FEE_POLICY } from '../domain/quote.js';

/** Prices a cart: products, stock and fees, all from the server. */
@Injectable()
export class GetQuoteUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
    @Inject(FEE_POLICY) private readonly fees: FeePolicy,
  ) {}

  async execute(items: readonly OrderLineRequest[]): Promise<Result<Quote, DomainError>> {
    const products = await this.products.findByIds([...new Set(items.map((item) => item.productId))]);
    return calculateQuote(products, items, this.fees);
  }
}

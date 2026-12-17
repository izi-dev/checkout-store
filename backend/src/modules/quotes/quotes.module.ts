import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { buildFeePolicy } from '../../config/fee-policy.config.js';
import { ProductsModule } from '../products/products.module.js';
import { GetQuoteUseCase } from './application/get-quote.use-case.js';
import { FEE_POLICY } from './domain/quote.js';
import { QuotesController } from './infrastructure/http/quotes.controller.js';

@Module({
  imports: [ProductsModule],
  controllers: [QuotesController],
  providers: [
    GetQuoteUseCase,
    { provide: FEE_POLICY, inject: [ConfigService], useFactory: buildFeePolicy },
  ],
  exports: [FEE_POLICY],
})
export class QuotesModule {}

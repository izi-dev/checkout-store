import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { buildPaymentGatewayConfig } from '../../config/payment-gateway.config.js';
import { CustomersModule } from '../customers/customers.module.js';
import { ProductsModule } from '../products/products.module.js';
import { QuotesModule } from '../quotes/quotes.module.js';
import { CreateTransactionUseCase } from './application/create-transaction.use-case.js';
import { GetPaymentConfigUseCase } from './application/get-payment-config.use-case.js';
import { GetTransactionUseCase } from './application/get-transaction.use-case.js';
import { PAYMENT_GATEWAY } from './domain/payment-gateway.js';
import { TRANSACTION_REPOSITORY } from './domain/transaction.js';
import { HttpPaymentGateway } from './infrastructure/gateway/http-payment-gateway.js';
import { PaymentsController } from './infrastructure/http/payments.controller.js';
import { TransactionsController } from './infrastructure/http/transactions.controller.js';
import { TransactionOrmEntity } from './infrastructure/persistence/transaction.orm-entity.js';
import { TypeOrmTransactionRepository } from './infrastructure/persistence/typeorm-transaction.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionOrmEntity]),
    ProductsModule,
    CustomersModule,
    QuotesModule,
  ],
  controllers: [TransactionsController, PaymentsController],
  providers: [
    CreateTransactionUseCase,
    GetTransactionUseCase,
    GetPaymentConfigUseCase,
    { provide: TRANSACTION_REPOSITORY, useClass: TypeOrmTransactionRepository },
    {
      provide: PAYMENT_GATEWAY,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new HttpPaymentGateway(buildPaymentGatewayConfig(config)),
    },
  ],
})
export class TransactionsModule {}

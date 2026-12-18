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
import { HandlePaymentEventUseCase } from './application/handle-payment-event.use-case.js';
import { PAYMENT_EVENT_VERIFIER } from './domain/payment-event-verifier.js';
import { PAYMENT_GATEWAY } from './domain/payment-gateway.js';
import { TRANSACTION_REPOSITORY } from './domain/transaction.js';
import { ChecksumPaymentEventVerifier } from './infrastructure/gateway/checksum-payment-event-verifier.js';
import { HttpPaymentGateway } from './infrastructure/gateway/http-payment-gateway.js';
import { PaymentEventsController } from './infrastructure/http/payment-events.controller.js';
import { PaymentsController } from './infrastructure/http/payments.controller.js';
import { TransactionsController } from './infrastructure/http/transactions.controller.js';
import { TransactionItemOrmEntity } from './infrastructure/persistence/transaction-item.orm-entity.js';
import { TransactionOrmEntity } from './infrastructure/persistence/transaction.orm-entity.js';
import { TypeOrmTransactionRepository } from './infrastructure/persistence/typeorm-transaction.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionOrmEntity, TransactionItemOrmEntity]),
    ProductsModule,
    CustomersModule,
    QuotesModule,
  ],
  controllers: [TransactionsController, PaymentsController, PaymentEventsController],
  providers: [
    CreateTransactionUseCase,
    GetTransactionUseCase,
    GetPaymentConfigUseCase,
    HandlePaymentEventUseCase,
    { provide: TRANSACTION_REPOSITORY, useClass: TypeOrmTransactionRepository },
    {
      provide: PAYMENT_GATEWAY,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new HttpPaymentGateway(buildPaymentGatewayConfig(config)),
    },
    {
      provide: PAYMENT_EVENT_VERIFIER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new ChecksumPaymentEventVerifier(config.get<string>('PAYMENT_EVENTS_SECRET')),
    },
  ],
})
export class TransactionsModule {}

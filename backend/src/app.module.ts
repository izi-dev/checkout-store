import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { validateEnv } from './config/env.validation.js';
import { buildTypeOrmOptions } from './config/typeorm.config.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health/health.controller.js';
import { CustomersModule } from './modules/customers/customers.module.js';
import { DeliveriesModule } from './modules/deliveries/deliveries.module.js';
import { ProductsModule } from './modules/products/products.module.js';
import { QuotesModule } from './modules/quotes/quotes.module.js';
import { TransactionsModule } from './modules/transactions/transactions.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    TypeOrmModule.forRootAsync({ inject: [ConfigService], useFactory: buildTypeOrmOptions }),
    DatabaseModule,
    ProductsModule,
    QuotesModule,
    CustomersModule,
    TransactionsModule,
    DeliveriesModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

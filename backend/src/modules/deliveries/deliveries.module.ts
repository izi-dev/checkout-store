import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminKeyGuard } from '../../shared/infrastructure/http/admin-key.guard.js';
import { GetDeliveryUseCase, UpdateDeliveryStatusUseCase } from './application/delivery.use-cases.js';
import { DELIVERY_REPOSITORY } from './domain/delivery.js';
import { DeliveriesController } from './infrastructure/http/deliveries.controller.js';
import { DeliveryOrmEntity } from './infrastructure/persistence/delivery.orm-entity.js';
import { TypeOrmDeliveryRepository } from './infrastructure/persistence/typeorm-delivery.repository.js';

@Module({
  imports: [TypeOrmModule.forFeature([DeliveryOrmEntity])],
  controllers: [DeliveriesController],
  providers: [
    GetDeliveryUseCase,
    UpdateDeliveryStatusUseCase,
    AdminKeyGuard,
    { provide: DELIVERY_REPOSITORY, useClass: TypeOrmDeliveryRepository },
  ],
})
export class DeliveriesModule {}

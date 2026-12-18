import { Inject, Injectable } from '@nestjs/common';
import { DomainError, notFound } from '../../../shared/domain/domain-error.js';
import { flatMap, flatMapAsync, fromNullable, ok, Result } from '../../../shared/domain/result.js';
import type { Delivery, DeliveryRepository, DeliveryStatus } from '../domain/delivery.js';
import { changeDeliveryStatus, DELIVERY_REPOSITORY } from '../domain/delivery.js';

const findDelivery = async (repository: DeliveryRepository, id: string) =>
  fromNullable(await repository.findById(id), () => notFound(`Delivery ${id} not found`));

@Injectable()
export class GetDeliveryUseCase {
  constructor(
    @Inject(DELIVERY_REPOSITORY)
    private readonly deliveries: DeliveryRepository,
  ) {}

  execute(id: string): Promise<Result<Delivery, DomainError>> {
    return findDelivery(this.deliveries, id);
  }
}

@Injectable()
export class UpdateDeliveryStatusUseCase {
  constructor(
    @Inject(DELIVERY_REPOSITORY)
    private readonly deliveries: DeliveryRepository,
  ) {}

  async execute(id: string, status: DeliveryStatus): Promise<Result<Delivery, DomainError>> {
    const changed = flatMap(await findDelivery(this.deliveries, id), (delivery) =>
      changeDeliveryStatus(delivery, status),
    );
    return flatMapAsync(changed, async (delivery) =>
      ok(await this.deliveries.updateStatus(delivery.id, delivery.status)),
    );
  }
}

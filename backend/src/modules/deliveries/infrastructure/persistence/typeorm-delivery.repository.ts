import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Delivery, DeliveryRepository, DeliveryStatus } from '../../domain/delivery.js';
import { DeliveryOrmEntity } from './delivery.orm-entity.js';

export const toDeliveryDomain = (row: DeliveryOrmEntity): Delivery => ({
  id: row.id,
  transactionId: row.transactionId,
  recipientName: row.recipientName,
  phone: row.phone,
  address: row.address,
  city: row.city,
  region: row.region,
  status: row.status,
});

@Injectable()
export class TypeOrmDeliveryRepository implements DeliveryRepository {
  constructor(
    @InjectRepository(DeliveryOrmEntity)
    private readonly repository: Repository<DeliveryOrmEntity>,
  ) {}

  async findById(id: string): Promise<Delivery | null> {
    const row = await this.repository.findOneBy({ id });
    return row ? toDeliveryDomain(row) : null;
  }

  async updateStatus(id: string, status: DeliveryStatus): Promise<Delivery> {
    await this.repository.update({ id }, { status });
    return toDeliveryDomain(await this.repository.findOneByOrFail({ id }));
  }
}

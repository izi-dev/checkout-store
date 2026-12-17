import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { conflict, DomainError } from '../../../../shared/domain/domain-error.js';
import { err, ok, Result } from '../../../../shared/domain/result.js';
import { DeliveryOrmEntity } from '../../../deliveries/infrastructure/persistence/delivery.orm-entity.js';
import { ProductOrmEntity } from '../../../products/infrastructure/persistence/product.orm-entity.js';
import type {
  NewPendingTransaction,
  PaymentOutcome,
  Transaction,
  TransactionRepository,
} from '../../domain/transaction.js';
import { TransactionOrmEntity } from './transaction.orm-entity.js';

const toDomain = (row: TransactionOrmEntity): Transaction => ({
  id: row.id,
  reference: row.reference,
  status: row.status,
  statusMessage: row.statusMessage,
  productId: row.productId,
  customerId: row.customerId,
  quantity: row.quantity,
  currency: row.currency,
  productAmountInCents: row.productAmountInCents,
  baseFeeInCents: row.baseFeeInCents,
  deliveryFeeInCents: row.deliveryFeeInCents,
  totalInCents: row.totalInCents,
  gatewayTransactionId: row.gatewayTransactionId,
  delivery: { id: row.delivery.id, status: row.delivery.status },
  createdAt: row.createdAt,
});

/** Unit of work for the checkout: transaction, stock reservation and delivery change together. */
@Injectable()
export class TypeOrmTransactionRepository implements TransactionRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  findById(id: string): Promise<Transaction | null> {
    return this.findOne(this.dataSource.manager, { id });
  }

  findByIdempotencyKey(key: string): Promise<Transaction | null> {
    return this.findOne(this.dataSource.manager, { idempotencyKey: key });
  }

  createPending(data: NewPendingTransaction): Promise<Result<Transaction, DomainError>> {
    return this.dataSource.transaction(async (manager) => {
      // Atomic reservation: never sells more units than available, even under concurrency.
      const reserved = await manager
        .createQueryBuilder()
        .update(ProductOrmEntity)
        .set({ stock: () => 'stock - :quantity' })
        .where('id = :productId AND stock >= :quantity')
        .setParameters({ productId: data.productId, quantity: data.quantity })
        .execute();
      if (reserved.affected !== 1) return err(conflict('Not enough stock for this order'));

      const { delivery, ...transaction } = data;
      const saved = await manager.save(
        manager.create(TransactionOrmEntity, { ...transaction, status: 'PENDING', statusMessage: null }),
      );
      await manager.save(
        manager.create(DeliveryOrmEntity, { ...delivery, transactionId: saved.id, status: 'AWAITING_PAYMENT' }),
      );
      return ok((await this.findOne(manager, { id: saved.id }))!);
    });
  }

  async attachGatewayTransaction(id: string, gatewayTransactionId: string): Promise<Transaction> {
    await this.dataSource.manager.update(TransactionOrmEntity, { id }, { gatewayTransactionId });
    return (await this.findById(id))!;
  }

  finalize(id: string, outcome: PaymentOutcome): Promise<Transaction> {
    return this.dataSource.transaction(async (manager) => {
      // Only a PENDING transaction can be finalized: repeated calls are no-ops.
      const updated = await manager
        .createQueryBuilder()
        .update(TransactionOrmEntity)
        .set({ status: outcome.status, statusMessage: outcome.message })
        .where('id = :id AND status = :pending', { id, pending: 'PENDING' })
        .execute();

      const transaction = (await this.findOne(manager, { id }))!;
      if (updated.affected !== 1) return transaction;

      if (outcome.status === 'APPROVED') {
        await manager.update(DeliveryOrmEntity, { transactionId: id }, { status: 'PREPARING' });
      } else {
        await manager.increment(ProductOrmEntity, { id: transaction.productId }, 'stock', transaction.quantity);
        await manager.update(DeliveryOrmEntity, { transactionId: id }, { status: 'CANCELLED' });
      }
      return (await this.findOne(manager, { id }))!;
    });
  }

  private async findOne(
    manager: EntityManager,
    where: { id: string } | { idempotencyKey: string },
  ): Promise<Transaction | null> {
    const row = await manager.findOne(TransactionOrmEntity, { where, relations: { delivery: true } });
    return row ? toDomain(row) : null;
  }
}

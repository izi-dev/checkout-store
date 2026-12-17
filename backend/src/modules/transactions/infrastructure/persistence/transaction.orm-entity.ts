import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { bigintToNumber } from '../../../../shared/infrastructure/persistence/bigint.transformer.js';
import { CustomerOrmEntity } from '../../../customers/infrastructure/persistence/customer.orm-entity.js';
import { DeliveryOrmEntity } from '../../../deliveries/infrastructure/persistence/delivery.orm-entity.js';
import { ProductOrmEntity } from '../../../products/infrastructure/persistence/product.orm-entity.js';
import type { TransactionStatus } from '../../domain/transaction.js';

const money = { type: 'bigint' as const, transformer: bigintToNumber };

@Entity({ name: 'transactions' })
@Index(['status', 'createdAt'])
@Check('CHK_transactions_quantity_positive', '"quantity" > 0')
export class TransactionOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 40, unique: true })
  reference: string;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 64, unique: true, nullable: true })
  idempotencyKey: string | null;

  @Column({ type: 'varchar', length: 16 })
  status: TransactionStatus;

  @Column({ name: 'status_message', type: 'text', nullable: true })
  statusMessage: string | null;

  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @ManyToOne(() => ProductOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product: Relation<ProductOrmEntity>;

  @Column({ name: 'customer_id', type: 'uuid' })
  customerId: string;

  @ManyToOne(() => CustomerOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'customer_id' })
  customer: Relation<CustomerOrmEntity>;

  @OneToOne(() => DeliveryOrmEntity, (delivery) => delivery.transaction)
  delivery: Relation<DeliveryOrmEntity>;

  @Column({ type: 'integer' })
  quantity: number;

  @Column({ length: 3 })
  currency: string;

  @Column({ name: 'product_amount_in_cents', ...money })
  productAmountInCents: number;

  @Column({ name: 'base_fee_in_cents', ...money })
  baseFeeInCents: number;

  @Column({ name: 'delivery_fee_in_cents', ...money })
  deliveryFeeInCents: number;

  @Column({ name: 'total_in_cents', ...money })
  totalInCents: number;

  @Column({ name: 'gateway_transaction_id', type: 'varchar', length: 64, nullable: true })
  gatewayTransactionId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

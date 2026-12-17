import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import type { DeliveryStatus } from '../../domain/delivery.js';
import { TransactionOrmEntity } from '../../../transactions/infrastructure/persistence/transaction.orm-entity.js';

@Entity({ name: 'deliveries' })
export class DeliveryOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'transaction_id', type: 'uuid' })
  transactionId: string;

  @OneToOne(() => TransactionOrmEntity, (transaction) => transaction.delivery, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'transaction_id' })
  transaction: Relation<TransactionOrmEntity>;

  @Column({ name: 'recipient_name', length: 120 })
  recipientName: string;

  @Column({ length: 20 })
  phone: string;

  @Column({ length: 200 })
  address: string;

  @Column({ length: 80 })
  city: string;

  @Column({ length: 80 })
  region: string;

  @Column({ type: 'varchar', length: 20 })
  status: DeliveryStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

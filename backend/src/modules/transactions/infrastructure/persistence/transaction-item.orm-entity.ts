import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { bigintToNumber } from '../../../../shared/infrastructure/persistence/bigint.transformer.js';
import { ProductOrmEntity } from '../../../products/infrastructure/persistence/product.orm-entity.js';
import { TransactionOrmEntity } from './transaction.orm-entity.js';

const money = { type: 'bigint' as const, transformer: bigintToNumber };

/** One product line of an order. Name and price are copied: they must not change with the catalogue. */
@Entity({ name: 'transaction_items' })
@Check('CHK_transaction_items_quantity_positive', '"quantity" > 0')
@Index('UQ_transaction_items_product', ['transactionId', 'productId'], { unique: true })
export class TransactionItemOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'transaction_id', type: 'uuid' })
  transactionId: string;

  @ManyToOne(() => TransactionOrmEntity, (transaction) => transaction.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'transaction_id' })
  transaction: Relation<TransactionOrmEntity>;

  @Index('IDX_transaction_items_product_id')
  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @ManyToOne(() => ProductOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product: Relation<ProductOrmEntity>;

  @Column({ name: 'product_name', length: 120 })
  productName: string;

  @Column({ type: 'integer' })
  quantity: number;

  @Column({ name: 'unit_price_in_cents', ...money })
  unitPriceInCents: number;

  @Column({ name: 'amount_in_cents', ...money })
  amountInCents: number;
}

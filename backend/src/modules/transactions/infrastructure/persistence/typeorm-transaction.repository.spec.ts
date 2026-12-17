import type { DataSource } from 'typeorm';
import { startPostgres } from '../../../../../test/support/postgres.js';
import { CustomerOrmEntity } from '../../../customers/infrastructure/persistence/customer.orm-entity.js';
import { TypeOrmCustomerRepository } from '../../../customers/infrastructure/persistence/typeorm-customer.repository.js';
import { DeliveryOrmEntity } from '../../../deliveries/infrastructure/persistence/delivery.orm-entity.js';
import { TypeOrmDeliveryRepository } from '../../../deliveries/infrastructure/persistence/typeorm-delivery.repository.js';
import { ProductOrmEntity } from '../../../products/infrastructure/persistence/product.orm-entity.js';
import type { NewPendingTransaction } from '../../domain/transaction.js';
import { TypeOrmTransactionRepository } from './typeorm-transaction.repository.js';

describe('TypeORM repositories (PostgreSQL)', () => {
  let db: Awaited<ReturnType<typeof startPostgres>>;
  let dataSource: DataSource;
  let transactions: TypeOrmTransactionRepository;
  let customers: TypeOrmCustomerRepository;
  let deliveries: TypeOrmDeliveryRepository;
  let productId: string;
  let customerId: string;

  const stock = async () =>
    (await dataSource.getRepository(ProductOrmEntity).findOneByOrFail({ id: productId })).stock;

  const pending = (overrides: Partial<NewPendingTransaction> = {}): NewPendingTransaction => ({
    reference: `CS-${Math.random().toString(36).slice(2)}`,
    idempotencyKey: null,
    productId,
    customerId,
    quantity: 2,
    currency: 'COP',
    productAmountInCents: 3_000_000_000, // > 2^31: needs BIGINT
    baseFeeInCents: 300_000,
    deliveryFeeInCents: 1_000_000,
    totalInCents: 3_001_300_000,
    delivery: { recipientName: 'Ana', phone: '3001234567', address: 'Calle 10', city: 'Medellín', region: 'Antioquia' },
    ...overrides,
  });

  const created = async (overrides: Partial<NewPendingTransaction> = {}) => {
    const result = await transactions.createPending(pending(overrides));
    if (!result.ok) throw new Error(result.error.message);
    return result.value;
  };

  beforeAll(async () => {
    db = await startPostgres();
    dataSource = db.dataSource;
    transactions = new TypeOrmTransactionRepository(dataSource);
    customers = new TypeOrmCustomerRepository(dataSource.getRepository(CustomerOrmEntity));
    deliveries = new TypeOrmDeliveryRepository(dataSource.getRepository(DeliveryOrmEntity));
    customerId = (await customers.upsertByEmail({ fullName: 'Ana', email: 'ana@example.com', phone: '3001234567' })).id;
  }, 60_000);

  afterAll(() => db.stop());

  beforeEach(async () => {
    const product = await dataSource.getRepository(ProductOrmEntity).save({
      name: 'Parlante',
      description: 'desc',
      priceInCents: 1_500_000_000,
      currency: 'COP',
      stock: 5,
      imageUrl: '/x.svg',
    });
    productId = product.id;
  });

  it('creates a PENDING transaction, reserves stock and opens the delivery', async () => {
    const transaction = await created({ idempotencyKey: 'key-1' });
    expect(transaction).toMatchObject({
      status: 'PENDING',
      quantity: 2,
      totalInCents: 3_001_300_000,
      gatewayTransactionId: null,
      delivery: { status: 'AWAITING_PAYMENT' },
    });
    expect(await stock()).toBe(3);
    await expect(transactions.findByIdempotencyKey('key-1')).resolves.toMatchObject({ id: transaction.id });
    await expect(transactions.findById('6f1c1a2e-1a2b-4c3d-8e4f-5a6b7c8d9e0f')).resolves.toBeNull();
  });

  it('rejects the order with CONFLICT and writes nothing when stock is short', async () => {
    const before = await dataSource.getRepository('transactions').count();
    await expect(transactions.createPending(pending({ quantity: 6 }))).resolves.toEqual({
      ok: false,
      error: { kind: 'CONFLICT', message: 'Not enough stock for this order' },
    });
    expect(await stock()).toBe(5);
    expect(await dataSource.getRepository('transactions').count()).toBe(before);
  });

  it('never oversells under concurrent orders', async () => {
    const results = await Promise.all(
      Array.from({ length: 4 }, () => transactions.createPending(pending({ quantity: 2 }))),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    expect(results.filter((r) => !r.ok)).toHaveLength(2);
    expect(await stock()).toBe(1);
  });

  it('APPROVED keeps the stock taken and assigns the delivery', async () => {
    const transaction = await created();
    await transactions.attachGatewayTransaction(transaction.id, 'gw-1');
    const approved = await transactions.finalize(transaction.id, { status: 'APPROVED', message: null });
    expect(approved).toMatchObject({ status: 'APPROVED', gatewayTransactionId: 'gw-1', delivery: { status: 'PREPARING' } });
    expect(await stock()).toBe(3);
  });

  it('a failed payment releases the stock once, even if finalized twice', async () => {
    const transaction = await created();
    await transactions.finalize(transaction.id, { status: 'DECLINED', message: 'Sin fondos' });
    const again = await transactions.finalize(transaction.id, { status: 'APPROVED', message: null });
    expect(again).toMatchObject({ status: 'DECLINED', statusMessage: 'Sin fondos', delivery: { status: 'CANCELLED' } });
    expect(await stock()).toBe(5);
  });

  it('enforces database constraints as a last line of defence', async () => {
    await expect(
      dataSource.getRepository(ProductOrmEntity).update({ id: productId }, { stock: -1 }),
    ).rejects.toThrow(/CHK_products_stock_non_negative/);
    await expect(created({ reference: 'DUP' }).then(() => created({ reference: 'DUP' }))).rejects.toThrow();
  });

  it('upserts customers by email', async () => {
    const updated = await customers.upsertByEmail({ fullName: 'Ana P', email: 'ana@example.com', phone: '3009999999' });
    expect(updated).toEqual({ id: customerId, fullName: 'Ana P', email: 'ana@example.com', phone: '3009999999' });
    await expect(customers.findById(customerId)).resolves.toMatchObject({ fullName: 'Ana P' });
    await expect(customers.findById('6f1c1a2e-1a2b-4c3d-8e4f-5a6b7c8d9e0f')).resolves.toBeNull();
  });

  it('reads and updates deliveries', async () => {
    const transaction = await created();
    const delivery = await deliveries.findById(transaction.delivery.id);
    expect(delivery).toMatchObject({ transactionId: transaction.id, city: 'Medellín', status: 'AWAITING_PAYMENT' });
    await expect(deliveries.updateStatus(transaction.delivery.id, 'PREPARING')).resolves.toMatchObject({ status: 'PREPARING' });
    await expect(deliveries.findById('6f1c1a2e-1a2b-4c3d-8e4f-5a6b7c8d9e0f')).resolves.toBeNull();
  });
});

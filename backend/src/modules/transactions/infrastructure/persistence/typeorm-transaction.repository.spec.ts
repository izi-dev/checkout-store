import type { DataSource } from 'typeorm';
import { startPostgres } from '../../../../../test/support/postgres.js';
import { CustomerOrmEntity } from '../../../customers/infrastructure/persistence/customer.orm-entity.js';
import { TypeOrmCustomerRepository } from '../../../customers/infrastructure/persistence/typeorm-customer.repository.js';
import { DeliveryOrmEntity } from '../../../deliveries/infrastructure/persistence/delivery.orm-entity.js';
import { TypeOrmDeliveryRepository } from '../../../deliveries/infrastructure/persistence/typeorm-delivery.repository.js';
import { ProductOrmEntity } from '../../../products/infrastructure/persistence/product.orm-entity.js';
import type { NewPendingTransaction, TransactionItem } from '../../domain/transaction.js';
import { TypeOrmTransactionRepository } from './typeorm-transaction.repository.js';

describe('TypeORM repositories (PostgreSQL)', () => {
  let db: Awaited<ReturnType<typeof startPostgres>>;
  let dataSource: DataSource;
  let transactions: TypeOrmTransactionRepository;
  let customers: TypeOrmCustomerRepository;
  let deliveries: TypeOrmDeliveryRepository;
  let productId: string;
  let otherProductId: string;
  let customerId: string;

  const stock = async (id = productId) =>
    (await dataSource.getRepository(ProductOrmEntity).findOneByOrFail({ id })).stock;

  const line = (quantity = 2, id = productId): TransactionItem => ({
    productId: id,
    productName: id === productId ? 'Parlante' : 'Reloj',
    quantity,
    unitPriceInCents: 1_500_000_000,
    amountInCents: 1_500_000_000 * quantity,
  });

  const pending = (overrides: Partial<NewPendingTransaction> = {}): NewPendingTransaction => ({
    reference: `CS-${Math.random().toString(36).slice(2)}`,
    idempotencyKey: null,
    customerId,
    items: [line()],
    currency: 'COP',
    productAmountInCents: 3_000_000_000, // > 2^31: needs BIGINT
    baseFeeInCents: 300_000,
    deliveryFeeInCents: 1_000_000,
    totalInCents: 3_001_300_000,
    delivery: {
      recipientName: 'Ana',
      phone: '3001234567',
      address: 'Calle 10',
      city: 'Medellín',
      region: 'Antioquia',
    },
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
    customerId = (
      await customers.upsertByEmail({ fullName: 'Ana', email: 'ana@example.com', phone: '3001234567' })
    ).id;
  }, 60_000);

  afterAll(() => db.stop());

  beforeEach(async () => {
    const save = (name: string) =>
      dataSource
        .getRepository(ProductOrmEntity)
        .save({
          name: `${name} ${crypto.randomUUID()}`,
          description: 'desc',
          priceInCents: 1_500_000_000,
          currency: 'COP',
          stock: 5,
          imageUrl: '/x.svg',
        });
    productId = (await save('Parlante')).id;
    otherProductId = (await save('Reloj')).id;
  });

  it('creates a PENDING transaction, reserves stock and opens the delivery', async () => {
    const transaction = await created({ idempotencyKey: 'key-1' });
    expect(transaction).toMatchObject({
      status: 'PENDING',
      items: [line()],
      totalInCents: 3_001_300_000,
      gatewayTransactionId: null,
      delivery: { status: 'AWAITING_PAYMENT' },
    });
    expect(await stock()).toBe(3);
    await expect(transactions.findByIdempotencyKey('key-1')).resolves.toMatchObject({ id: transaction.id });
    await expect(transactions.findByReference(transaction.reference)).resolves.toMatchObject({
      id: transaction.id,
    });
    await expect(transactions.findById('6f1c1a2e-1a2b-4c3d-8e4f-5a6b7c8d9e0f')).resolves.toBeNull();
  });

  it('rejects the order with CONFLICT and writes nothing when stock is short', async () => {
    const before = await dataSource.getRepository('transactions').count();
    // The first line fits, the second does not: the first reservation is rolled back too.
    await expect(
      transactions.createPending(pending({ items: [line(1), line(6, otherProductId)] })),
    ).resolves.toEqual({ ok: false, error: { kind: 'CONFLICT', message: 'Not enough stock for Reloj' } });
    expect(await stock()).toBe(5);
    expect(await stock(otherProductId)).toBe(5);
    expect(await dataSource.getRepository('transactions').count()).toBe(before);
  });

  it('never oversells under concurrent orders', async () => {
    const results = await Promise.all(Array.from({ length: 4 }, () => transactions.createPending(pending())));
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    expect(results.filter((r) => !r.ok)).toHaveLength(2);
    expect(await stock()).toBe(1);
  });

  it('APPROVED keeps the stock taken and assigns the delivery', async () => {
    const transaction = await created();
    await transactions.attachGatewayTransaction(transaction.id, 'gw-1');
    const approved = await transactions.finalize(transaction.id, { status: 'APPROVED', message: null });
    expect(approved).toMatchObject({
      status: 'APPROVED',
      gatewayTransactionId: 'gw-1',
      delivery: { status: 'PREPARING' },
    });
    expect(await stock()).toBe(3);
  });

  it('stores every line of a cart with its price', async () => {
    const transaction = await created({ items: [line(2), line(1, otherProductId)] });
    expect(transaction.items).toEqual([line(2), line(1, otherProductId)]);
    expect(await stock()).toBe(3);
    expect(await stock(otherProductId)).toBe(4);
  });

  it('a failed payment releases the stock of every line once, even if finalized twice', async () => {
    const transaction = await created({ items: [line(2), line(1, otherProductId)] });
    await transactions.finalize(transaction.id, { status: 'DECLINED', message: 'Sin fondos' });
    const again = await transactions.finalize(transaction.id, { status: 'APPROVED', message: null });
    expect(again).toMatchObject({
      status: 'DECLINED',
      statusMessage: 'Sin fondos',
      delivery: { status: 'CANCELLED' },
    });
    expect(await stock()).toBe(5);
    expect(await stock(otherProductId)).toBe(5);
  });

  it('enforces database constraints as a last line of defence', async () => {
    await expect(
      dataSource.getRepository(ProductOrmEntity).update({ id: productId }, { stock: -1 }),
    ).rejects.toThrow(/CHK_products_stock_non_negative/);
    await expect(created({ reference: 'DUP' }).then(() => created({ reference: 'DUP' }))).rejects.toThrow();
    await expect(created({ items: [line(0)] })).rejects.toThrow(
      /CHK_products_stock_non_negative|CHK_transaction_items_quantity_positive/,
    );
  });

  it('upserts customers by email', async () => {
    const updated = await customers.upsertByEmail({
      fullName: 'Ana P',
      email: 'ana@example.com',
      phone: '3009999999',
    });
    expect(updated).toEqual({
      id: customerId,
      fullName: 'Ana P',
      email: 'ana@example.com',
      phone: '3009999999',
    });
    await expect(customers.findById(customerId)).resolves.toMatchObject({ fullName: 'Ana P' });
    await expect(customers.findById('6f1c1a2e-1a2b-4c3d-8e4f-5a6b7c8d9e0f')).resolves.toBeNull();
  });

  it('reads and updates deliveries', async () => {
    const transaction = await created();
    const delivery = await deliveries.findById(transaction.delivery.id);
    expect(delivery).toMatchObject({
      transactionId: transaction.id,
      city: 'Medellín',
      status: 'AWAITING_PAYMENT',
    });
    await expect(deliveries.updateStatus(transaction.delivery.id, 'PREPARING')).resolves.toMatchObject({
      status: 'PREPARING',
    });
    await expect(deliveries.findById('6f1c1a2e-1a2b-4c3d-8e4f-5a6b7c8d9e0f')).resolves.toBeNull();
  });
});

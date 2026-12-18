import { aProduct } from '../../../../test/support/product.fixture.js';
import { fakePaymentGateway, gatewayDown } from '../../../../test/support/fake-payment-gateway.js';
import { InMemoryStore } from '../../../../test/support/in-memory-store.js';
import { ok } from '../../../shared/domain/result.js';
import {
  CreateTransactionCommand,
  CreateTransactionUseCase,
  newReference,
} from './create-transaction.use-case.js';
import { GetPaymentConfigUseCase } from './get-payment-config.use-case.js';
import { GetTransactionUseCase } from './get-transaction.use-case.js';

const fees = { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 };

type CommandOverrides = Partial<CreateTransactionCommand> & { productId?: string; quantity?: number };

/** One-line cart by default; productId/quantity are shortcuts for that line. */
const command = ({
  productId = aProduct().id,
  quantity = 2,
  ...overrides
}: CommandOverrides = {}): CreateTransactionCommand => ({
  idempotencyKey: null,
  items: [{ productId, quantity }],
  customer: { fullName: 'Ana Pérez', email: 'ana@example.com', phone: '3001234567' },
  delivery: { address: 'Calle 10 # 20-30', city: 'Medellín', region: 'Antioquia' },
  cardToken: 'tok_test',
  termsAccepted: true,
  ...overrides,
});

const setup = (stock = 5) => {
  const store = new InMemoryStore([aProduct({ priceInCents: 1_000_000, stock })]);
  const gateway = fakePaymentGateway();
  const create = new CreateTransactionUseCase(
    store.productRepository,
    store.customerRepository,
    store.transactionRepository,
    gateway,
    fees,
  );
  const get = new GetTransactionUseCase(store.transactionRepository, gateway);
  const stockOf = () => store.products.get(aProduct().id)!.stock;
  return { store, gateway, create, get, stockOf };
};

describe('CreateTransactionUseCase', () => {
  it('prices on the server, reserves stock and charges the card (PENDING)', async () => {
    const { create, gateway, stockOf, store } = setup();
    const result = await create.execute(command());

    expect(result).toMatchObject({
      ok: true,
      value: {
        status: 'PENDING',
        items: [
          { productId: aProduct().id, productName: 'Test product', quantity: 2, amountInCents: 2_000_000 },
        ],
        productAmountInCents: 2_000_000,
        totalInCents: 3_300_000,
        gatewayTransactionId: 'gw-1',
        delivery: { status: 'AWAITING_PAYMENT' },
      },
    });
    expect(stockOf()).toBe(3);
    expect(gateway.createCardPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        amountInCents: 3_300_000,
        currency: 'COP',
        cardToken: 'tok_test',
        // Fresh tokens from the gateway, never from the client.
        acceptanceToken: 'acc',
        personalDataToken: 'pers',
        shipping: expect.objectContaining({ recipientName: 'Ana Pérez', city: 'Medellín' }),
      }),
    );
    expect([...store.customers.values()]).toHaveLength(1);
  });

  it('finalizes immediately when the gateway answers with a final status', async () => {
    const { create, gateway, stockOf } = setup();
    gateway.createCardPayment.mockResolvedValueOnce(
      ok({ id: 'gw-2', status: 'DECLINED', message: 'Fondos insuficientes' }),
    );
    const result = await create.execute(command());
    expect(result).toMatchObject({
      ok: true,
      value: { status: 'DECLINED', statusMessage: 'Fondos insuficientes', delivery: { status: 'CANCELLED' } },
    });
    expect(stockOf()).toBe(5);
  });

  it('stores ERROR and releases stock when the gateway rejects the request', async () => {
    const { create, gateway, stockOf } = setup();
    gateway.createCardPayment.mockResolvedValueOnce(gatewayDown());
    const result = await create.execute(command());
    expect(result).toMatchObject({ ok: true, value: { status: 'ERROR', gatewayTransactionId: null } });
    expect(stockOf()).toBe(5);
  });

  it('stores ERROR without charging when fresh acceptance tokens cannot be fetched', async () => {
    const { create, gateway, stockOf } = setup();
    gateway.getClientConfig.mockResolvedValueOnce(gatewayDown());
    const result = await create.execute(command());
    expect(result).toMatchObject({ ok: true, value: { status: 'ERROR' } });
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
    expect(stockOf()).toBe(5);
  });

  it('returns the original transaction for a repeated idempotency key', async () => {
    const { create, gateway } = setup();
    const first = await create.execute(command({ idempotencyKey: 'key-1' }));
    const second = await create.execute(command({ idempotencyKey: 'key-1' }));
    expect(second).toEqual(first);
    expect(gateway.createCardPayment).toHaveBeenCalledTimes(1);
    expect(gateway.getClientConfig).toHaveBeenCalledTimes(1);
  });

  it('fails without charging when the product is missing, quantity invalid or stock short', async () => {
    const { create, gateway } = setup(1);
    await expect(create.execute(command({ productId: 'nope' }))).resolves.toMatchObject({
      ok: false,
      error: { kind: 'NOT_FOUND' },
    });
    await expect(create.execute(command({ quantity: 0 }))).resolves.toMatchObject({
      ok: false,
      error: { kind: 'VALIDATION' },
    });
    await expect(create.execute(command({ quantity: 2 }))).resolves.toMatchObject({
      ok: false,
      error: { kind: 'CONFLICT' },
    });
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
  });

  it('orders several products at once and releases all of them when the payment fails', async () => {
    const { store, gateway, create } = setup(5);
    const wave = aProduct({
      id: '9a1e5c9a-3b2d-4c8e-9a1f-2d3e4f5a6b7c',
      name: 'Wave',
      priceInCents: 500_000,
      stock: 2,
    });
    store.products.set(wave.id, wave);
    gateway.createCardPayment.mockResolvedValue(
      ok({ id: 'gw-2', status: 'DECLINED', message: 'Fondos insuficientes' }),
    );

    const result = await create.execute(
      command({
        items: [
          { productId: aProduct().id, quantity: 1 },
          { productId: wave.id, quantity: 2 },
        ],
      }),
    );
    expect(result).toMatchObject({
      ok: true,
      value: { status: 'DECLINED', productAmountInCents: 2_000_000, totalInCents: 3_300_000 },
    });
    expect(result.ok && result.value.items.map((item) => item.productName)).toEqual(['Test product', 'Wave']);
    expect(store.products.get(aProduct().id)!.stock).toBe(5);
    expect(store.products.get(wave.id)!.stock).toBe(2);
    expect(gateway.createCardPayment).toHaveBeenCalledWith(
      expect.objectContaining({ amountInCents: 3_300_000 }),
    );
  });

  it('reserves nothing when one line of the cart is short', async () => {
    const { store, gateway, create } = setup(5);
    const wave = aProduct({ id: '9a1e5c9a-3b2d-4c8e-9a1f-2d3e4f5a6b7c', name: 'Wave', stock: 1 });
    store.products.set(wave.id, wave);
    const result = await create.execute(
      command({
        items: [
          { productId: aProduct().id, quantity: 1 },
          { productId: wave.id, quantity: 2 },
        ],
      }),
    );
    expect(result).toMatchObject({ ok: false, error: { kind: 'CONFLICT' } });
    expect(store.products.get(aProduct().id)!.stock).toBe(5);
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
  });

  it('propagates a conflict when stock runs out between pricing and reservation', async () => {
    const { store, gateway } = setup(2);
    const transactions = store.transactionRepository;
    const racingRepository = {
      ...transactions,
      // Another buyer takes the last units right after this order was priced.
      createPending: async (data: Parameters<typeof transactions.createPending>[0]) => {
        const { productId } = data.items[0];
        store.products.set(productId, { ...store.products.get(productId)!, stock: 0 });
        return transactions.createPending(data);
      },
    };
    const create = new CreateTransactionUseCase(
      store.productRepository,
      store.customerRepository,
      racingRepository,
      gateway,
      fees,
    );
    const result = await create.execute(command({ quantity: 1 }));
    expect(result).toMatchObject({ ok: false, error: { kind: 'CONFLICT' } });
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
  });

  it('generates readable unique references', () => {
    expect(newReference()).toMatch(/^CS-[0-9A-Z]+-[0-9A-F]{8}$/);
    expect(newReference()).not.toBe(newReference());
  });
});

describe('GetTransactionUseCase', () => {
  it('syncs a PENDING transaction with the gateway and assigns the delivery', async () => {
    const { create, get, stockOf } = setup();
    const created = await create.execute(command());
    const id = created.ok ? created.value.id : '';

    const result = await get.execute(id);
    expect(result).toMatchObject({
      ok: true,
      value: { status: 'APPROVED', delivery: { status: 'PREPARING' } },
    });
    expect(stockOf()).toBe(3);
  });

  it('releases stock when the gateway reports a decline', async () => {
    const { create, get, gateway, stockOf } = setup();
    const created = await create.execute(command());
    gateway.getPayment.mockResolvedValueOnce(ok({ id: 'gw-1', status: 'VOIDED', message: null }));
    await get.execute(created.ok ? created.value.id : '');
    expect(stockOf()).toBe(5);
  });

  it('keeps PENDING while the gateway is processing or unavailable', async () => {
    const { create, get, gateway } = setup();
    const created = await create.execute(command());
    const id = created.ok ? created.value.id : '';

    gateway.getPayment.mockResolvedValueOnce(ok({ id: 'gw-1', status: 'PENDING', message: null }));
    await expect(get.execute(id)).resolves.toMatchObject({ value: { status: 'PENDING' } });
    gateway.getPayment.mockResolvedValueOnce(gatewayDown());
    await expect(get.execute(id)).resolves.toMatchObject({ value: { status: 'PENDING' } });
  });

  it('does not call the gateway for final transactions and is idempotent', async () => {
    const { create, get, gateway } = setup();
    const created = await create.execute(command());
    const id = created.ok ? created.value.id : '';
    await get.execute(id);
    await get.execute(id);
    expect(gateway.getPayment).toHaveBeenCalledTimes(1);
  });

  it('does not call the gateway when the payment was never created', async () => {
    const { create, get, gateway, store } = setup();
    const created = await create.execute(command());
    const id = created.ok ? created.value.id : '';
    store.transactions.set(id, { ...store.transactions.get(id)!, gatewayTransactionId: null });
    await expect(get.execute(id)).resolves.toMatchObject({ value: { status: 'PENDING' } });
    expect(gateway.getPayment).not.toHaveBeenCalled();
  });

  it('returns NOT_FOUND for unknown transactions', async () => {
    const { get } = setup();
    await expect(get.execute('missing')).resolves.toMatchObject({ ok: false, error: { kind: 'NOT_FOUND' } });
  });
});

describe('GetPaymentConfigUseCase', () => {
  it('returns the gateway client configuration', async () => {
    const gateway = fakePaymentGateway();
    await expect(new GetPaymentConfigUseCase(gateway).execute()).resolves.toMatchObject({
      ok: true,
      value: { publicKey: 'pub_test' },
    });
  });
});

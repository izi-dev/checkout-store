import { fakePaymentGateway } from '../../../../test/support/fake-payment-gateway.js';
import { InMemoryStore } from '../../../../test/support/in-memory-store.js';
import { EVENTS_SECRET, signedEvent } from '../../../../test/support/payment-events.js';
import { aProduct } from '../../../../test/support/product.fixture.js';
import { ChecksumPaymentEventVerifier } from '../infrastructure/gateway/checksum-payment-event-verifier.js';
import { CreateTransactionUseCase } from './create-transaction.use-case.js';
import { HandlePaymentEventUseCase } from './handle-payment-event.use-case.js';

describe('HandlePaymentEventUseCase (webhook)', () => {
  let store: InMemoryStore;
  let useCase: HandlePaymentEventUseCase;

  /** A PENDING order already sent to the gateway (it answered PENDING). */
  const pendingOrder = async () => {
    const gateway = fakePaymentGateway();
    gateway.createCardPayment.mockResolvedValue({
      ok: true,
      value: { id: 'gw-1', status: 'PENDING', message: null },
    });
    const created = await new CreateTransactionUseCase(
      store.productRepository,
      store.customerRepository,
      store.transactionRepository,
      gateway,
      { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
    ).execute({
      items: [{ productId: aProduct().id, quantity: 1 }],
      customer: { fullName: 'Ana', email: 'ana@example.com', phone: '3001234567' },
      delivery: { address: 'Calle 1', city: 'Bogotá', region: 'Cundinamarca' },
      cardToken: 'tok',
      termsAccepted: true,
      idempotencyKey: null,
    });
    if (!created.ok) throw new Error(created.error.message);
    return created.value;
  };

  const eventFor = (
    order: { reference: string; totalInCents: number },
    overrides: Record<string, unknown> = {},
    options = {},
  ) =>
    signedEvent(
      {
        id: 'gw-1',
        reference: order.reference,
        status: 'APPROVED',
        amount_in_cents: order.totalInCents,
        ...overrides,
      },
      options,
    );

  beforeEach(() => {
    store = new InMemoryStore([aProduct({ priceInCents: 1_000_000, stock: 3 })]);
    useCase = new HandlePaymentEventUseCase(
      store.transactionRepository,
      new ChecksumPaymentEventVerifier(EVENTS_SECRET),
    );
  });

  it('finalizes a PENDING order as APPROVED and assigns the delivery', async () => {
    const order = await pendingOrder();
    await expect(useCase.execute(eventFor(order))).resolves.toEqual({ ok: true, value: 'FINALIZED' });
    await expect(store.transactionRepository.findById(order.id)).resolves.toMatchObject({
      status: 'APPROVED',
      delivery: { status: 'PREPARING' },
    });
  });

  it('a DECLINED event releases the stock, and replays are idempotent', async () => {
    const order = await pendingOrder();
    const declined = eventFor(order, { status: 'DECLINED', status_message: 'Fondos insuficientes' });
    await expect(useCase.execute(declined)).resolves.toEqual({ ok: true, value: 'FINALIZED' });
    await expect(useCase.execute(declined)).resolves.toEqual({ ok: true, value: 'ALREADY_FINAL' });
    expect(store.products.get(aProduct().id)?.stock).toBe(3);
    await expect(store.transactionRepository.findById(order.id)).resolves.toMatchObject({
      status: 'DECLINED',
      statusMessage: 'Fondos insuficientes',
    });
  });

  it('keeps the order PENDING for a PENDING event and ignores other event types', async () => {
    const order = await pendingOrder();
    await expect(useCase.execute(eventFor(order, { status: 'PENDING' }))).resolves.toEqual({
      ok: true,
      value: 'STILL_PENDING',
    });
    await expect(useCase.execute(eventFor(order, {}, { event: 'nequi_token.updated' }))).resolves.toEqual({
      ok: true,
      value: 'IGNORED',
    });
    await expect(store.transactionRepository.findById(order.id)).resolves.toMatchObject({
      status: 'PENDING',
    });
  });

  it('never touches an order when reference, amount or gateway id do not match', async () => {
    const order = await pendingOrder();
    for (const overrides of [{ reference: 'unknown' }, { amount_in_cents: 1 }, { id: 'gw-other' }]) {
      await expect(useCase.execute(eventFor(order, overrides))).resolves.toEqual({
        ok: true,
        value: 'UNKNOWN_TRANSACTION',
      });
    }
    await expect(store.transactionRepository.findById(order.id)).resolves.toMatchObject({
      status: 'PENDING',
    });
  });

  it('rejects forged and malformed events', async () => {
    const order = await pendingOrder();
    await expect(useCase.execute(eventFor(order, {}, { secret: 'forged' }))).resolves.toMatchObject({
      ok: false,
      error: { kind: 'UNAUTHORIZED' },
    });
    const malformed: unknown[] = [
      null,
      [],
      { event: 'transaction.updated', data: {}, signature: { properties: [], checksum: 'x' }, timestamp: 1 },
      { event: 'transaction.updated', data: {}, signature: { properties: [1], checksum: 'x' }, timestamp: 1 },
      {
        event: 'transaction.updated',
        data: {},
        signature: { properties: ['a'], checksum: 'x' },
        timestamp: 'now',
      },
    ];
    for (const body of malformed) {
      await expect(useCase.execute(body)).resolves.toMatchObject({
        ok: false,
        error: { kind: 'VALIDATION' },
      });
    }
    // Signed but incomplete payloads are rejected too.
    await expect(useCase.execute(eventFor(order, { status: 'WEIRD' }))).resolves.toMatchObject({
      ok: false,
      error: { kind: 'VALIDATION' },
    });
    const noTransaction = { ...eventFor(order), data: {} };
    noTransaction.signature.properties = ['transaction.id'];
    await expect(useCase.execute(noTransaction)).resolves.toMatchObject({ ok: false });
  });
});

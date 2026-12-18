import { InMemoryStore } from '../../../../test/support/in-memory-store.js';
import type { Delivery } from '../domain/delivery.js';
import { changeDeliveryStatus } from '../domain/delivery.js';
import { GetDeliveryUseCase, UpdateDeliveryStatusUseCase } from './delivery.use-cases.js';

const aDelivery = (overrides: Partial<Delivery> = {}): Delivery => ({
  id: 'd-1',
  transactionId: 't-1',
  recipientName: 'Ana Pérez',
  phone: '3001234567',
  address: 'Calle 10 # 20-30',
  city: 'Medellín',
  region: 'Antioquia',
  status: 'PREPARING',
  ...overrides,
});

describe('changeDeliveryStatus', () => {
  it('allows PREPARING → SHIPPED → DELIVERED', () => {
    expect(changeDeliveryStatus(aDelivery(), 'SHIPPED')).toMatchObject({
      ok: true,
      value: { status: 'SHIPPED' },
    });
    expect(changeDeliveryStatus(aDelivery({ status: 'SHIPPED' }), 'DELIVERED')).toMatchObject({ ok: true });
  });

  it.each([
    ['AWAITING_PAYMENT', 'SHIPPED'],
    ['PREPARING', 'DELIVERED'],
    ['CANCELLED', 'SHIPPED'],
    ['DELIVERED', 'SHIPPED'],
  ] as const)('rejects %s → %s', (from, to) => {
    expect(changeDeliveryStatus(aDelivery({ status: from }), to)).toEqual({
      ok: false,
      error: { kind: 'VALIDATION', message: `Delivery cannot move from ${from} to ${to}` },
    });
  });
});

describe('delivery use cases', () => {
  const setup = () => {
    const store = new InMemoryStore();
    store.deliveries.set('d-1', aDelivery());
    return {
      get: new GetDeliveryUseCase(store.deliveryRepository),
      update: new UpdateDeliveryStatusUseCase(store.deliveryRepository),
      store,
    };
  };

  it('gets a delivery or NOT_FOUND', async () => {
    const { get } = setup();
    await expect(get.execute('d-1')).resolves.toMatchObject({ ok: true, value: { id: 'd-1' } });
    await expect(get.execute('x')).resolves.toMatchObject({ ok: false, error: { kind: 'NOT_FOUND' } });
  });

  it('persists valid transitions only', async () => {
    const { update, store } = setup();
    await expect(update.execute('d-1', 'SHIPPED')).resolves.toMatchObject({
      ok: true,
      value: { status: 'SHIPPED' },
    });
    expect(store.deliveries.get('d-1')!.status).toBe('SHIPPED');
    await expect(update.execute('d-1', 'SHIPPED')).resolves.toMatchObject({
      ok: false,
      error: { kind: 'VALIDATION' },
    });
    await expect(update.execute('x', 'SHIPPED')).resolves.toMatchObject({
      ok: false,
      error: { kind: 'NOT_FOUND' },
    });
  });
});

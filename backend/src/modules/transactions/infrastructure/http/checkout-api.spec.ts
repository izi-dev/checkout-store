import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { fakePaymentGateway, gatewayDown } from '../../../../../test/support/fake-payment-gateway.js';
import { createHttpApp } from '../../../../../test/support/http-app.js';
import { InMemoryStore } from '../../../../../test/support/in-memory-store.js';
import { EVENTS_SECRET, signedEvent } from '../../../../../test/support/payment-events.js';
import { aProduct } from '../../../../../test/support/product.fixture.js';
import { AdminKeyGuard } from '../../../../shared/infrastructure/http/admin-key.guard.js';
import { GetCustomerUseCase } from '../../../customers/application/get-customer.use-case.js';
import { CUSTOMER_REPOSITORY } from '../../../customers/domain/customer.js';
import { CustomersController } from '../../../customers/infrastructure/http/customers.controller.js';
import {
  GetDeliveryUseCase,
  UpdateDeliveryStatusUseCase,
} from '../../../deliveries/application/delivery.use-cases.js';
import { DELIVERY_REPOSITORY } from '../../../deliveries/domain/delivery.js';
import { DeliveriesController } from '../../../deliveries/infrastructure/http/deliveries.controller.js';
import { PRODUCT_REPOSITORY } from '../../../products/domain/product.repository.js';
import { FEE_POLICY } from '../../../quotes/domain/quote.js';
import { CreateTransactionUseCase } from '../../application/create-transaction.use-case.js';
import { GetPaymentConfigUseCase } from '../../application/get-payment-config.use-case.js';
import { GetTransactionUseCase } from '../../application/get-transaction.use-case.js';
import { HandlePaymentEventUseCase } from '../../application/handle-payment-event.use-case.js';
import { PAYMENT_EVENT_VERIFIER } from '../../domain/payment-event-verifier.js';
import { ChecksumPaymentEventVerifier } from '../gateway/checksum-payment-event-verifier.js';
import { PaymentEventsController } from './payment-events.controller.js';
import { PAYMENT_GATEWAY } from '../../domain/payment-gateway.js';
import { TRANSACTION_REPOSITORY } from '../../domain/transaction.js';
import { PaymentsController } from './payments.controller.js';
import { TransactionsController } from './transactions.controller.js';

const UNKNOWN_ID = '0b6f3c4e-1a2b-4c3d-8e4f-5a6b7c8d9e0f';

const items = (productId: unknown = aProduct().id, quantity: unknown = 1) => [{ productId, quantity }];

const body = (overrides: Record<string, unknown> = {}) => ({
  items: items(),
  customer: { fullName: '  Ana Pérez ', email: 'ANA@Example.com', phone: '3001234567' },
  delivery: { address: 'Calle 10 # 20-30', city: 'Medellín', region: 'Antioquia' },
  cardToken: 'tok_test_123',
  termsAccepted: true,
  ...overrides,
});

describe('Checkout API (transactions, payments, customers, deliveries)', () => {
  let app: INestApplication;
  let store: InMemoryStore;
  let gateway: ReturnType<typeof fakePaymentGateway>;

  beforeEach(async () => {
    store = new InMemoryStore([aProduct({ priceInCents: 1_000_000, stock: 3 })]);
    gateway = fakePaymentGateway();
    app = await createHttpApp(
      [
        TransactionsController,
        PaymentsController,
        PaymentEventsController,
        CustomersController,
        DeliveriesController,
      ],
      [
        CreateTransactionUseCase,
        GetTransactionUseCase,
        GetPaymentConfigUseCase,
        HandlePaymentEventUseCase,
        GetCustomerUseCase,
        GetDeliveryUseCase,
        UpdateDeliveryStatusUseCase,
        AdminKeyGuard,
        { provide: ConfigService, useValue: new ConfigService({ ADMIN_API_KEY: 'admin-secret' }) },
        { provide: PRODUCT_REPOSITORY, useValue: store.productRepository },
        { provide: CUSTOMER_REPOSITORY, useValue: store.customerRepository },
        { provide: TRANSACTION_REPOSITORY, useValue: store.transactionRepository },
        { provide: DELIVERY_REPOSITORY, useValue: store.deliveryRepository },
        { provide: PAYMENT_GATEWAY, useValue: gateway },
        { provide: PAYMENT_EVENT_VERIFIER, useValue: new ChecksumPaymentEventVerifier(EVENTS_SECRET) },
        { provide: FEE_POLICY, useValue: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 } },
      ],
    );
  });

  afterEach(() => app.close());

  const http = () => request(app.getHttpServer());
  const createTransaction = (payload = body(), key?: string) => {
    const req = http().post('/api/transactions').send(payload);
    return key ? req.set('Idempotency-Key', key) : req;
  };

  describe('POST /api/payments/events (webhook)', () => {
    it('settles a PENDING order from a signed event and rejects forged or malformed ones', async () => {
      gateway.createCardPayment.mockResolvedValue({
        ok: true,
        value: { id: 'gw-9', status: 'PENDING', message: null },
      });
      const { body: order } = await createTransaction().expect(201);
      const event = (options = {}) =>
        signedEvent(
          { id: 'gw-9', reference: order.reference, status: 'APPROVED', amount_in_cents: order.totalInCents },
          options,
        );

      await http()
        .post('/api/payments/events')
        .send(event({ secret: 'forged' }))
        .expect(401);
      await http().post('/api/payments/events').send({ hello: 'world' }).expect(400);
      await http()
        .post('/api/payments/events')
        .send(event())
        .expect(200, { received: true, outcome: 'FINALIZED' });
      await http()
        .post('/api/payments/events')
        .send(event())
        .expect(200, { received: true, outcome: 'ALREADY_FINAL' });
      gateway.getPayment.mockClear();
      const { body: settled } = await http().get(`/api/transactions/${order.id}`).expect(200);
      expect(settled.status).toBe('APPROVED');
      expect(gateway.getPayment).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/payments/config', () => {
    it('returns the public tokenization config', async () => {
      const response = await http().get('/api/payments/config').expect(200);
      expect(response.body).toMatchObject({ publicKey: 'pub_test', termsUrl: expect.any(String) });
      expect(response.body).not.toHaveProperty('acceptanceToken');
      expect(response.body).not.toHaveProperty('personalDataToken');
    });

    it('responds 502 when the gateway is down', async () => {
      gateway.getClientConfig.mockResolvedValueOnce(gatewayDown());
      await http().get('/api/payments/config').expect(502);
    });
  });

  describe('POST /api/transactions', () => {
    it('201 with a PENDING transaction priced by the server', async () => {
      const response = await createTransaction().expect(201);
      expect(response.body).toMatchObject({
        status: 'PENDING',
        reference: expect.stringMatching(/^CS-/),
        items: [
          { productId: aProduct().id, productName: 'Test product', quantity: 1, amountInCents: 1_000_000 },
        ],
        totalInCents: 2_300_000,
        delivery: { status: 'AWAITING_PAYMENT' },
      });
      expect(response.body).not.toHaveProperty('customerId');
      expect(gateway.createCardPayment).toHaveBeenCalledWith(
        expect.objectContaining({
          customer: expect.objectContaining({ email: 'ana@example.com', fullName: 'Ana Pérez' }),
        }),
      );
    });

    it('ignores client-sent amounts (rejected as unknown fields)', async () => {
      await createTransaction(body({ totalInCents: 1 })).expect(400);
    });

    it.each([
      ['no items', { items: [] }],
      ['items not an array', { items: { productId: aProduct().id, quantity: 1 } }],
      ['bad product id', { items: items('x') }],
      ['zero quantity', { items: items(undefined, 0) }],
      ['quantity as string', { items: items(undefined, '1') }],
      ['client price in a line', { items: [{ productId: aProduct().id, quantity: 1, unitPriceInCents: 1 }] }],
      ['invalid email', { customer: { fullName: 'Ana', email: 'nope', phone: '3001234567' } }],
      ['invalid phone', { customer: { fullName: 'Ana', email: 'a@b.co', phone: '12345' } }],
      ['short address', { delivery: { address: 'x', city: 'Medellín', region: 'Antioquia' } }],
      ['missing token', { cardToken: '' }],
      ['terms not accepted', { termsAccepted: false }],
      ['client acceptance tokens', { acceptanceToken: 'reused' }],
      ['raw card number', { cardNumber: '4242424242424242' }],
    ])('400 for %s', async (_case, overrides) => {
      await createTransaction(body(overrides)).expect(400);
      expect(gateway.createCardPayment).not.toHaveBeenCalled();
    });

    it('400 for a malformed Idempotency-Key', async () => {
      await createTransaction(body(), 'short').expect(400);
    });

    it('is idempotent with the same Idempotency-Key', async () => {
      const first = await createTransaction(body(), 'checkout-key-0001').expect(201);
      const second = await createTransaction(body(), 'checkout-key-0001').expect(201);
      expect(second.body.id).toBe(first.body.id);
      expect(gateway.createCardPayment).toHaveBeenCalledTimes(1);
    });

    it('404 for an unknown product and 409 when stock is short', async () => {
      await createTransaction(body({ items: items(UNKNOWN_ID) })).expect(404);
      await createTransaction(body({ items: items(undefined, 4) })).expect(409);
    });
  });

  describe('GET /api/transactions/:id', () => {
    it('syncs with the gateway and returns the final status', async () => {
      const { body: created } = await createTransaction().expect(201);
      const response = await http().get(`/api/transactions/${created.id}`).expect(200);
      expect(response.body).toMatchObject({
        id: created.id,
        status: 'APPROVED',
        delivery: { status: 'PREPARING' },
      });
    });

    it('400 for a non-UUID id and 404 for an unknown one', async () => {
      await http().get('/api/transactions/abc').expect(400);
      await http().get(`/api/transactions/${UNKNOWN_ID}`).expect(404);
    });
  });

  describe('GET /api/customers/:id', () => {
    it('returns the customer with masked personal data', async () => {
      await createTransaction().expect(201);
      const customer = [...store.customers.values()][0];
      const response = await http().get(`/api/customers/${customer.id}`).expect(200);
      expect(response.body).toEqual({
        id: customer.id,
        fullName: 'Ana Pérez',
        email: 'a***@example.com',
        phone: '******4567',
      });
      await http().get(`/api/customers/${UNKNOWN_ID}`).expect(404);
    });
  });

  describe('/api/deliveries/:id', () => {
    const approvedDelivery = async () => {
      const { body: created } = await createTransaction().expect(201);
      await http().get(`/api/transactions/${created.id}`).expect(200);
      return created.delivery.id as string;
    };

    it('GET returns the delivery with a masked phone', async () => {
      const id = await approvedDelivery();
      const response = await http().get(`/api/deliveries/${id}`).expect(200);
      expect(response.body).toMatchObject({ id, status: 'PREPARING', phone: '******4567', city: 'Medellín' });
      await http().get(`/api/deliveries/${UNKNOWN_ID}`).expect(404);
    });

    it('PATCH moves it through shipping with the admin key', async () => {
      const id = await approvedDelivery();
      const patch = (status: string, key = 'admin-secret') =>
        http().patch(`/api/deliveries/${id}`).set('X-Admin-Key', key).send({ status });

      await patch('SHIPPED', 'wrong-secret').expect(401);
      await http().patch(`/api/deliveries/${id}`).send({ status: 'SHIPPED' }).expect(401);
      await patch('CANCELLED').expect(400);
      await patch('DELIVERED').expect(400);
      await patch('SHIPPED').expect(200);
      const delivered = await patch('DELIVERED').expect(200);
      expect(delivered.body.status).toBe('DELIVERED');
    });
  });
});

describe('AdminKeyGuard', () => {
  it('rejects everything when no ADMIN_API_KEY is configured', () => {
    const guard = new AdminKeyGuard(new ConfigService({}));
    const context = { switchToHttp: () => ({ getRequest: () => ({ headers: { 'x-admin-key': 'x' } }) }) };
    expect(() => guard.canActivate(context as never)).toThrow('Unauthorized');
  });
});

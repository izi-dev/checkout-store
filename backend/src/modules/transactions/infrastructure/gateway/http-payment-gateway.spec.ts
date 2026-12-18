import { createHash } from 'node:crypto';
import { jest } from '@jest/globals';
import type { CardPaymentRequest } from '../../domain/payment-gateway.js';
import {
  HttpPaymentGateway,
  integritySignature,
  toGatewayPayment,
  toInternationalPhone,
} from './http-payment-gateway.js';

const config = {
  baseUrl: 'https://gateway.test/v1',
  publicKey: 'pub_test',
  privateKey: 'prv_test',
  integritySecret: 'integrity_test',
  timeoutMs: 1000,
};

const response = (status: number, body: unknown) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

const request: CardPaymentRequest = {
  reference: 'CS-1',
  amountInCents: 3_300_000,
  currency: 'COP',
  cardToken: 'tok_test',
  acceptanceToken: 'acc',
  personalDataToken: 'pers',
  customer: { email: 'ana@example.com', fullName: 'Ana Pérez', phone: '3001234567' },
  shipping: {
    recipientName: 'Ana Pérez',
    phone: '3001234567',
    address: 'Calle 10',
    city: 'Medellín',
    region: 'Antioquia',
  },
};

const setup = () => {
  const fetchFn = jest.fn<typeof fetch>();
  return { fetchFn, gateway: new HttpPaymentGateway(config, fetchFn) };
};

const sentBody = (fetchFn: jest.Mock<typeof fetch>) => JSON.parse(fetchFn.mock.calls[0][1]!.body as string);

describe('HttpPaymentGateway', () => {
  it('signs reference + amount + currency + secret with SHA-256', () => {
    expect(integritySignature('CS-1', 3_300_000, 'COP', 'integrity_test')).toBe(
      createHash('sha256').update('CS-13300000COPintegrity_test').digest('hex'),
    );
  });

  it('adds the country code to Colombian mobiles only', () => {
    expect(toInternationalPhone('3001234567')).toBe('573001234567');
    expect(toInternationalPhone('573001234567')).toBe('573001234567');
  });

  it('maps unknown statuses to ERROR', () => {
    expect(toGatewayPayment({ id: '1', status: 'APPROVED' })).toEqual({
      id: '1',
      status: 'APPROVED',
      message: null,
    });
    expect(toGatewayPayment({ id: '1', status: 'WEIRD' })).toEqual({
      id: '1',
      status: 'ERROR',
      message: 'Unknown status WEIRD',
    });
    expect(toGatewayPayment({ id: '1', status: 'ERROR', status_message: 'x' })).toMatchObject({
      message: 'x',
    });
    expect(toGatewayPayment({ id: '1', status: 'ERROR' })).toMatchObject({ message: null });
  });

  it('builds the browser config from the merchant acceptance data', async () => {
    const { fetchFn, gateway } = setup();
    fetchFn.mockResolvedValue(
      response(200, {
        data: {
          presigned_acceptance: { acceptance_token: 'acc', permalink: 'https://terms' },
          presigned_personal_data_auth: { acceptance_token: 'pers', permalink: 'https://data' },
        },
      }),
    );
    await expect(gateway.getClientConfig()).resolves.toEqual({
      ok: true,
      value: {
        publicKey: 'pub_test',
        tokenizationUrl: 'https://gateway.test/v1/tokens/cards',
        acceptanceToken: 'acc',
        termsUrl: 'https://terms',
        personalDataToken: 'pers',
        personalDataUrl: 'https://data',
      },
    });
    expect(fetchFn.mock.calls[0][0]).toBe('https://gateway.test/v1/merchants/pub_test');
  });

  it('creates a signed card transaction with the private key', async () => {
    const { fetchFn, gateway } = setup();
    fetchFn.mockResolvedValue(
      response(201, { data: { id: 'gw-1', status: 'PENDING', status_message: null } }),
    );

    await expect(gateway.createCardPayment(request)).resolves.toEqual({
      ok: true,
      value: { id: 'gw-1', status: 'PENDING', message: null },
    });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://gateway.test/v1/transactions');
    expect(init).toMatchObject({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer prv_test' }),
    });
    expect(sentBody(fetchFn)).toMatchObject({
      reference: 'CS-1',
      amount_in_cents: 3_300_000,
      currency: 'COP',
      signature: integritySignature('CS-1', 3_300_000, 'COP', 'integrity_test'),
      acceptance_token: 'acc',
      accept_personal_auth: 'pers',
      payment_method: { type: 'CARD', token: 'tok_test', installments: 1 },
      customer_data: { phone_number: '573001234567' },
      shipping_address: { country: 'CO', city: 'Medellín' },
    });
  });

  it('reads a transaction status', async () => {
    const { fetchFn, gateway } = setup();
    fetchFn.mockResolvedValue(
      response(200, { data: { id: 'gw 1', status: 'DECLINED', status_message: 'Sin fondos' } }),
    );
    await expect(gateway.getPayment('gw 1')).resolves.toEqual({
      ok: true,
      value: { id: 'gw 1', status: 'DECLINED', message: 'Sin fondos' },
    });
    expect(fetchFn.mock.calls[0][0]).toBe('https://gateway.test/v1/transactions/gw%201');
  });

  it('turns HTTP errors into GATEWAY errors', async () => {
    const { fetchFn, gateway } = setup();
    fetchFn.mockResolvedValueOnce(
      response(422, {
        error: {
          type: 'INPUT_VALIDATION_ERROR',
          messages: { 'payment_method.token': ['4242 is not valid'] },
        },
      }),
    );
    await expect(gateway.createCardPayment(request)).resolves.toEqual({
      ok: false,
      error: {
        kind: 'GATEWAY',
        message: 'Payment gateway rejected the request (422: INPUT_VALIDATION_ERROR [payment_method.token])',
      },
    });

    fetchFn.mockResolvedValueOnce(response(401, { error: { reason: 'Invalid key' } }));
    await expect(gateway.getPayment('x')).resolves.toMatchObject({
      error: { message: expect.stringContaining('401: Invalid key') },
    });

    fetchFn.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError();
      },
    } as unknown as Response);
    await expect(gateway.getPayment('x')).resolves.toMatchObject({
      error: { message: expect.stringContaining('unexpected response') },
    });
  });

  it('turns network failures and timeouts into GATEWAY errors', async () => {
    const { fetchFn, gateway } = setup();
    fetchFn.mockRejectedValueOnce(new DOMException('timeout', 'TimeoutError'));
    await expect(gateway.getPayment('x')).resolves.toEqual({
      ok: false,
      error: { kind: 'GATEWAY', message: 'Payment gateway unavailable' },
    });
    fetchFn.mockRejectedValueOnce('boom');
    await expect(gateway.getClientConfig()).resolves.toMatchObject({ ok: false });
  });
});

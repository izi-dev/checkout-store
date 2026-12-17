import { jest } from '@jest/globals';
import { gatewayError } from '../../src/shared/domain/domain-error.js';
import { err, ok } from '../../src/shared/domain/result.js';
import type { PaymentGateway } from '../../src/modules/transactions/domain/payment-gateway.js';

export const clientConfig = {
  publicKey: 'pub_test',
  tokenizationUrl: 'https://gateway.test/v1/tokens/cards',
  acceptanceToken: 'acc',
  termsUrl: 'https://gateway.test/terms.pdf',
  personalDataToken: 'pers',
  personalDataUrl: 'https://gateway.test/data.pdf',
};

export const fakePaymentGateway = () => ({
  getClientConfig: jest.fn<PaymentGateway['getClientConfig']>().mockResolvedValue(ok(clientConfig)),
  createCardPayment: jest
    .fn<PaymentGateway['createCardPayment']>()
    .mockResolvedValue(ok({ id: 'gw-1', status: 'PENDING', message: null })),
  getPayment: jest
    .fn<PaymentGateway['getPayment']>()
    .mockResolvedValue(ok({ id: 'gw-1', status: 'APPROVED', message: null })),
});

export const gatewayDown = () => err(gatewayError('Payment gateway unavailable'));

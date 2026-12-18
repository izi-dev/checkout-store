import { aPaymentConfig, aTransaction, jsonResponse } from '../../../../test/fixtures';
import { paymentConfigApi } from '../payment/paymentConfig';
import { transactionApi } from './transactionApi';

describe('checkout API clients', () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

  it('creates a transaction with an idempotency key', async () => {
    fetchMock.mockResolvedValue(jsonResponse(aTransaction(), { status: 201 }));
    await transactionApi.create({} as never, 'key-123456');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/api/transactions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'Idempotency-Key': 'key-123456' }),
      }),
    );
  });

  it('reads a transaction and the payment config', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(aTransaction()))
      .mockResolvedValueOnce(jsonResponse(aPaymentConfig()));
    await expect(transactionApi.get('a/b')).resolves.toEqual(aTransaction());
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/transactions/a%2Fb');
    await expect(paymentConfigApi.get()).resolves.toEqual(aPaymentConfig());
    expect(fetchMock.mock.calls[1][0]).toBe('http://api.test/api/payments/config');
  });
});

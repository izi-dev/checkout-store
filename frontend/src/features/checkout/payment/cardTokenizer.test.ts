import { aPaymentConfig, jsonResponse } from '../../../../test/fixtures';
import { tokenizeCard, TokenizationError } from './cardTokenizer';

const card = { number: '4242 4242 4242 4242', holderName: '  Ana Pérez ', expiry: '03/29', cvc: '123' };

describe('tokenizeCard', () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

  it('sends the card to the gateway with the public key and returns only the token', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: { id: 'tok_1' } }, { status: 201 }));
    await expect(tokenizeCard(aPaymentConfig(), card, 'VISA')).resolves.toEqual({
      token: 'tok_1',
      brand: 'VISA',
      last4: '4242',
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://gateway.test/v1/tokens/cards');
    expect(init.headers).toEqual({
      Authorization: 'Bearer pub_test_key',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(init.body)).toEqual({
      number: '4242424242424242',
      cvc: '123',
      exp_month: '03',
      exp_year: '29',
      card_holder: 'Ana Pérez',
    });
  });

  it('fails with a friendly message when the gateway rejects the card', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: { type: 'INPUT_VALIDATION_ERROR' } }, { status: 422 }));
    await expect(tokenizeCard(aPaymentConfig(), card, 'VISA')).rejects.toThrow(
      'La pasarela rechazó la tarjeta',
    );
  });

  it('fails when the response is not JSON', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.reject(new Error('html')) });
    await expect(tokenizeCard(aPaymentConfig(), card, 'VISA')).rejects.toBeInstanceOf(TokenizationError);
  });

  it('fails when the gateway is unreachable', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(tokenizeCard(aPaymentConfig(), { ...card, expiry: '' }, 'VISA')).rejects.toThrow(
      'No pudimos conectar',
    );
  });
});

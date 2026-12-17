import { onlyDigits, parseExpiry, type CardBrand, type CardForm } from '../cardValidation';
import type { PaymentConfig } from './paymentConfig';

export interface CardToken {
  token: string;
  brand: CardBrand;
  last4: string;
}

export class TokenizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TokenizationError';
  }
}

/**
 * Sends the card straight from the browser to the payment gateway, authenticated
 * with the public key. Our API only ever receives the resulting token.
 */
export const tokenizeCard = async (
  config: Pick<PaymentConfig, 'publicKey' | 'tokenizationUrl'>,
  card: CardForm,
  brand: CardBrand,
): Promise<CardToken> => {
  const expiry = parseExpiry(card.expiry);
  const number = onlyDigits(card.number);
  let response: Response;
  try {
    response = await fetch(config.tokenizationUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.publicKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        number,
        cvc: card.cvc,
        exp_month: String(expiry?.month ?? '').padStart(2, '0'),
        exp_year: String((expiry?.year ?? 0) % 100).padStart(2, '0'),
        card_holder: card.holderName.trim(),
      }),
    });
  } catch {
    throw new TokenizationError('No pudimos conectar con la pasarela de pagos. Intenta de nuevo.');
  }

  const body = (await response.json().catch(() => ({}))) as { data?: { id?: string } };
  if (!response.ok || !body.data?.id) {
    throw new TokenizationError('La pasarela rechazó la tarjeta. Revisa los datos e intenta de nuevo.');
  }
  return { token: body.data.id, brand, last4: number.slice(-4) };
};

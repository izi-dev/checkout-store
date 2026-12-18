import { createHash, timingSafeEqual } from 'node:crypto';
import type { SignedPaymentEvent } from '../../domain/payment-event.js';
import { readProperty } from '../../domain/payment-event.js';
import type { PaymentEventVerifier } from '../../domain/payment-event-verifier.js';

/**
 * Gateway event signature: sha256(values of signature.properties read from data, in order
 * + timestamp + events secret), hex. Without a secret every event is rejected (closed by default).
 */
export class ChecksumPaymentEventVerifier implements PaymentEventVerifier {
  constructor(private readonly secret: string | undefined) {}

  isAuthentic(event: SignedPaymentEvent): boolean {
    if (!this.secret) return false;
    const values = event.properties.map((property) => String(readProperty(event.data, property) ?? ''));
    const expected = createHash('sha256')
      .update(`${values.join('')}${event.timestamp}${this.secret}`)
      .digest();
    const provided = Buffer.from(event.checksum.toLowerCase(), 'hex');
    return provided.length === expected.length && timingSafeEqual(provided, expected);
  }
}

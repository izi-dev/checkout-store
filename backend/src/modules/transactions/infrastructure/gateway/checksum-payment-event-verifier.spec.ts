import { EVENTS_SECRET, signedEvent } from '../../../../../test/support/payment-events.js';
import { parseSignedEvent } from '../../domain/payment-event.js';
import { ChecksumPaymentEventVerifier } from './checksum-payment-event-verifier.js';

const parsed = (body: unknown) => {
  const result = parseSignedEvent(body);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

describe('ChecksumPaymentEventVerifier', () => {
  const transaction = { id: 'gw-1', status: 'APPROVED', amount_in_cents: 1000, reference: 'ref-1' };
  const verifier = new ChecksumPaymentEventVerifier(EVENTS_SECRET);

  it('accepts an event signed with the secret (checksum in any case)', () => {
    const event = parsed(signedEvent(transaction));
    expect(verifier.isAuthentic(event)).toBe(true);
    expect(verifier.isAuthentic({ ...event, checksum: event.checksum.toLowerCase() })).toBe(true);
  });

  it('rejects tampered data, a wrong secret, a bad checksum or a missing secret', () => {
    const event = parsed(signedEvent(transaction));
    const tampered = { ...event, data: { transaction: { ...transaction, status: 'DECLINED' } } };
    expect(verifier.isAuthentic(tampered)).toBe(false);
    expect(verifier.isAuthentic({ ...event, timestamp: event.timestamp + 1 })).toBe(false);
    expect(verifier.isAuthentic(parsed(signedEvent(transaction, { secret: 'other' })))).toBe(false);
    expect(verifier.isAuthentic({ ...event, checksum: 'abc' })).toBe(false);
    expect(verifier.isAuthentic({ ...event, properties: ['transaction.missing'] })).toBe(false);
    expect(new ChecksumPaymentEventVerifier('').isAuthentic(event)).toBe(false);
    expect(new ChecksumPaymentEventVerifier(undefined).isAuthentic(event)).toBe(false);
  });
});

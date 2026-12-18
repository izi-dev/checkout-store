import { createHash } from 'node:crypto';

export const EVENTS_SECRET = 'test_events_secret';

/** Builds a gateway "transaction.updated" event signed like the real one. */
export const signedEvent = (
  transaction: Record<string, unknown>,
  { secret = EVENTS_SECRET, event = 'transaction.updated', timestamp = 1_797_600_000 } = {},
) => {
  const properties = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'];
  const checksum = createHash('sha256')
    .update(`${transaction.id}${transaction.status}${transaction.amount_in_cents}${timestamp}${secret}`)
    .digest('hex')
    .toUpperCase();
  return {
    event,
    data: { transaction: { currency: 'COP', payment_method_type: 'CARD', ...transaction } },
    environment: 'test',
    signature: { properties, checksum },
    timestamp,
    sent_at: '2026-12-17T12:00:00.000Z',
  };
};

import { DomainError, validationError } from '../../../shared/domain/domain-error.js';
import { err, ok, Result } from '../../../shared/domain/result.js';
import type { TransactionStatus } from './transaction.js';

/** "transaction.updated" notification sent by the payment gateway. */
export interface PaymentEvent {
  readonly gatewayTransactionId: string;
  readonly reference: string;
  readonly status: TransactionStatus;
  readonly statusMessage: string | null;
  readonly amountInCents: number;
}

/** Signed envelope, before trusting it. `data` is what the checksum covers. */
export interface SignedPaymentEvent {
  readonly event: string;
  readonly data: Record<string, unknown>;
  readonly properties: readonly string[];
  readonly checksum: string;
  readonly timestamp: number;
}

/** What the webhook did with an event; always answered with 200 so the gateway stops retrying. */
export type PaymentEventOutcome =
  'FINALIZED' | 'ALREADY_FINAL' | 'STILL_PENDING' | 'UNKNOWN_TRANSACTION' | 'IGNORED';

const STATUSES: readonly TransactionStatus[] = ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Validates the envelope shape. The signature is checked by an adapter before the payload is used. */
export const parseSignedEvent = (body: unknown): Result<SignedPaymentEvent, DomainError> => {
  if (!isRecord(body) || !isRecord(body.data) || !isRecord(body.signature)) {
    return err(validationError('Malformed payment event'));
  }
  const { properties, checksum } = body.signature;
  if (
    typeof body.event !== 'string' ||
    !Number.isInteger(body.timestamp) ||
    typeof checksum !== 'string' ||
    !Array.isArray(properties) ||
    properties.length === 0 ||
    !properties.every((property) => typeof property === 'string')
  ) {
    return err(validationError('Malformed payment event signature'));
  }
  return ok({
    event: body.event,
    data: body.data,
    properties,
    checksum,
    timestamp: body.timestamp as number,
  });
};

/** Reads "transaction.status" style paths from the event data. */
export const readProperty = (data: Record<string, unknown>, path: string): unknown =>
  path.split('.').reduce<unknown>((value, key) => (isRecord(value) ? value[key] : undefined), data);

export const toPaymentEvent = (signed: SignedPaymentEvent): Result<PaymentEvent, DomainError> => {
  const transaction = signed.data.transaction;
  if (!isRecord(transaction)) return err(validationError('Event without transaction'));
  const { id, reference, status, status_message: message, amount_in_cents: amount } = transaction;
  if (
    typeof id !== 'string' ||
    typeof reference !== 'string' ||
    !STATUSES.includes(status as TransactionStatus) ||
    !Number.isInteger(amount)
  ) {
    return err(validationError('Event transaction is incomplete'));
  }
  return ok({
    gatewayTransactionId: id,
    reference,
    status: status as TransactionStatus,
    statusMessage: typeof message === 'string' ? message : null,
    amountInCents: amount as number,
  });
};

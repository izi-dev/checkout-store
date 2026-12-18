import type { DomainError } from '../../../shared/domain/domain-error.js';
import type { Result } from '../../../shared/domain/result.js';
import type { DeliveryStatus, NewDelivery } from '../../deliveries/domain/delivery.js';

export type TransactionStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';
export type FinalStatus = Exclude<TransactionStatus, 'PENDING'>;

export const isFinal = (status: TransactionStatus): status is FinalStatus => status !== 'PENDING';

/** A product line of the order, priced when the order was placed. */
export interface TransactionItem {
  readonly productId: string;
  readonly productName: string;
  readonly quantity: number;
  readonly unitPriceInCents: number;
  readonly amountInCents: number;
}

export interface Transaction {
  readonly id: string;
  readonly reference: string;
  readonly status: TransactionStatus;
  readonly statusMessage: string | null;
  readonly customerId: string;
  readonly items: readonly TransactionItem[];
  readonly currency: string;
  readonly productAmountInCents: number;
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
  readonly gatewayTransactionId: string | null;
  readonly delivery: { readonly id: string; readonly status: DeliveryStatus };
  readonly createdAt: Date;
}

export interface NewPendingTransaction {
  readonly reference: string;
  readonly idempotencyKey: string | null;
  readonly customerId: string;
  readonly items: readonly TransactionItem[];
  readonly currency: string;
  readonly productAmountInCents: number;
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
  readonly delivery: NewDelivery;
}

export interface PaymentOutcome {
  readonly status: FinalStatus;
  readonly message: string | null;
}

/**
 * Output port. Implementations must make createPending and finalize atomic:
 * - createPending reserves the stock of every line, all or nothing (CONFLICT when one is short),
 *   and creates the transaction (PENDING) with its delivery (AWAITING_PAYMENT).
 * - finalize only acts on a PENDING transaction (idempotent): APPROVED assigns the
 *   delivery (PREPARING); any failure releases the stock and cancels the delivery.
 */
export interface TransactionRepository {
  findById(id: string): Promise<Transaction | null>;
  findByIdempotencyKey(key: string): Promise<Transaction | null>;
  findByReference(reference: string): Promise<Transaction | null>;
  createPending(data: NewPendingTransaction): Promise<Result<Transaction, DomainError>>;
  attachGatewayTransaction(id: string, gatewayTransactionId: string): Promise<Transaction>;
  finalize(id: string, outcome: PaymentOutcome): Promise<Transaction>;
}

export const TRANSACTION_REPOSITORY = Symbol('TRANSACTION_REPOSITORY');

import { Inject, Injectable, Logger } from '@nestjs/common';
import { DomainError, unauthorized } from '../../../shared/domain/domain-error.js';
import { err, flatMap, flatMapAsync, ok, Result } from '../../../shared/domain/result.js';
import type { PaymentEvent, PaymentEventOutcome, SignedPaymentEvent } from '../domain/payment-event.js';
import { parseSignedEvent, toPaymentEvent } from '../domain/payment-event.js';
import type { PaymentEventVerifier } from '../domain/payment-event-verifier.js';
import { PAYMENT_EVENT_VERIFIER } from '../domain/payment-event-verifier.js';
import type { TransactionRepository } from '../domain/transaction.js';
import { isFinal, TRANSACTION_REPOSITORY } from '../domain/transaction.js';

/**
 * Webhook: the gateway pushes the final status, so the order is settled even if
 * the customer closed the browser before polling finished. Idempotent.
 */
@Injectable()
export class HandlePaymentEventUseCase {
  private readonly logger = new Logger(HandlePaymentEventUseCase.name);

  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactions: TransactionRepository,
    @Inject(PAYMENT_EVENT_VERIFIER)
    private readonly verifier: PaymentEventVerifier,
  ) {}

  async execute(body: unknown): Promise<Result<PaymentEventOutcome, DomainError>> {
    const signed = flatMap(parseSignedEvent(body), (event) => this.verify(event));
    return flatMapAsync(signed, async (event) => {
      if (event.event !== 'transaction.updated') return ok<PaymentEventOutcome>('IGNORED');
      return flatMapAsync(toPaymentEvent(event), (payment) => this.apply(payment));
    });
  }

  private verify(event: SignedPaymentEvent): Result<SignedPaymentEvent, DomainError> {
    return this.verifier.isAuthentic(event)
      ? ok(event)
      : err(unauthorized('Invalid payment event signature'));
  }

  private async apply(event: PaymentEvent): Promise<Result<PaymentEventOutcome, DomainError>> {
    const transaction = await this.transactions.findByReference(event.reference);
    // Signed, but not ours or not matching what we charged: never touch the order.
    if (
      !transaction ||
      transaction.totalInCents !== event.amountInCents ||
      (transaction.gatewayTransactionId !== null &&
        transaction.gatewayTransactionId !== event.gatewayTransactionId)
    ) {
      this.logger.warn(`Payment event for unknown transaction ${event.reference}`);
      return ok('UNKNOWN_TRANSACTION');
    }
    if (isFinal(transaction.status)) return ok('ALREADY_FINAL');
    if (!isFinal(event.status)) return ok('STILL_PENDING');

    await this.transactions.finalize(transaction.id, { status: event.status, message: event.statusMessage });
    this.logger.log(`Transaction ${transaction.reference} finalized by webhook: ${event.status}`);
    return ok('FINALIZED');
  }
}

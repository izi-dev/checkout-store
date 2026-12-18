import { Inject, Injectable } from '@nestjs/common';
import { DomainError, notFound } from '../../../shared/domain/domain-error.js';
import { flatMapAsync, fromNullable, ok, Result } from '../../../shared/domain/result.js';
import type { PaymentGateway } from '../domain/payment-gateway.js';
import { PAYMENT_GATEWAY } from '../domain/payment-gateway.js';
import type { Transaction, TransactionRepository } from '../domain/transaction.js';
import { isFinal, TRANSACTION_REPOSITORY } from '../domain/transaction.js';

/** Returns the transaction, first syncing a PENDING one with the gateway. */
@Injectable()
export class GetTransactionUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactions: TransactionRepository,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
  ) {}

  async execute(id: string): Promise<Result<Transaction, DomainError>> {
    const found = fromNullable(await this.transactions.findById(id), () =>
      notFound(`Transaction ${id} not found`),
    );
    return flatMapAsync(found, (transaction) => this.sync(transaction));
  }

  private async sync(transaction: Transaction): Promise<Result<Transaction, DomainError>> {
    if (isFinal(transaction.status) || !transaction.gatewayTransactionId) return ok(transaction);

    const payment = await this.gateway.getPayment(transaction.gatewayTransactionId);
    // Gateway unavailable or still processing: stay PENDING, the client polls again.
    if (!payment.ok || !isFinal(payment.value.status)) return ok(transaction);

    return ok(
      await this.transactions.finalize(transaction.id, {
        status: payment.value.status,
        message: payment.value.message,
      }),
    );
  }
}

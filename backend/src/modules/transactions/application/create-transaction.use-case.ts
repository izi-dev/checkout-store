import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { DomainError, notFound } from '../../../shared/domain/domain-error.js';
import { flatMap, flatMapAsync, fromNullable, ok, Result } from '../../../shared/domain/result.js';
import type { Customer, CustomerRepository } from '../../customers/domain/customer.js';
import { CUSTOMER_REPOSITORY } from '../../customers/domain/customer.js';
import type { ProductRepository } from '../../products/domain/product.repository.js';
import { PRODUCT_REPOSITORY } from '../../products/domain/product.repository.js';
import type { FeePolicy, Quote } from '../../quotes/domain/quote.js';
import { calculateQuote, FEE_POLICY } from '../../quotes/domain/quote.js';
import type { PaymentGateway } from '../domain/payment-gateway.js';
import { PAYMENT_GATEWAY } from '../domain/payment-gateway.js';
import type { Transaction, TransactionRepository } from '../domain/transaction.js';
import { isFinal, TRANSACTION_REPOSITORY } from '../domain/transaction.js';

export interface CreateTransactionCommand {
  idempotencyKey: string | null;
  productId: string;
  quantity: number;
  customer: { fullName: string; email: string; phone: string };
  delivery: { address: string; city: string; region: string };
  cardToken: string;
  /** The customer accepted the end-user policy and the personal data authorization. */
  termsAccepted: true;
}

/** Human-friendly, unique transaction number shown to the customer. */
export const newReference = (): string =>
  `CS-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 8).toUpperCase()}`;

/**
 * 1. Price the order on the server (never trust amounts from the client).
 * 2. Create the transaction in PENDING, reserving stock.
 * 3. Charge the card through the payment gateway, with fresh acceptance tokens
 *    (the gateway accepts each one only once, so they are never taken from the client).
 * 4. Store the gateway result (final statuses release stock or assign the delivery).
 */
@Injectable()
export class CreateTransactionUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
    @Inject(CUSTOMER_REPOSITORY) private readonly customers: CustomerRepository,
    @Inject(TRANSACTION_REPOSITORY) private readonly transactions: TransactionRepository,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    @Inject(FEE_POLICY) private readonly fees: FeePolicy,
  ) {}

  async execute(command: CreateTransactionCommand): Promise<Result<Transaction, DomainError>> {
    // A retried request (double click, refresh, network retry) returns the original transaction.
    if (command.idempotencyKey) {
      const existing = await this.transactions.findByIdempotencyKey(command.idempotencyKey);
      if (existing) return ok(existing);
    }

    const product = await this.products.findById(command.productId);
    const quote = flatMap(
      fromNullable(product, () => notFound(`Product ${command.productId} not found`)),
      (found) => calculateQuote(found, command.quantity, this.fees),
    );

    return flatMapAsync(quote, async (priced) => {
      const customer = await this.customers.upsertByEmail(command.customer);
      const pending = await this.createPending(command, priced, customer);
      return flatMapAsync(pending, (transaction) => this.charge(transaction, command, customer));
    });
  }

  private createPending(command: CreateTransactionCommand, quote: Quote, customer: Customer) {
    return this.transactions.createPending({
      reference: newReference(),
      idempotencyKey: command.idempotencyKey,
      productId: quote.productId,
      customerId: customer.id,
      quantity: quote.quantity,
      currency: quote.currency,
      productAmountInCents: quote.productAmountInCents,
      baseFeeInCents: quote.baseFeeInCents,
      deliveryFeeInCents: quote.deliveryFeeInCents,
      totalInCents: quote.totalInCents,
      delivery: {
        recipientName: customer.fullName,
        phone: customer.phone,
        ...command.delivery,
      },
    });
  }

  private async charge(
    transaction: Transaction,
    command: CreateTransactionCommand,
    customer: Customer,
  ): Promise<Result<Transaction, DomainError>> {
    const payment = await flatMapAsync(await this.gateway.getClientConfig(), (legal) =>
      this.gateway.createCardPayment({
        reference: transaction.reference,
        amountInCents: transaction.totalInCents,
        currency: transaction.currency,
        cardToken: command.cardToken,
        acceptanceToken: legal.acceptanceToken,
        personalDataToken: legal.personalDataToken,
        customer,
        shipping: { recipientName: customer.fullName, phone: customer.phone, ...command.delivery },
      }),
    );

    // The transaction already exists: a gateway failure is a result to store, not an HTTP error.
    if (!payment.ok) {
      return ok(
        await this.transactions.finalize(transaction.id, {
          status: 'ERROR',
          message: payment.error.message,
        }),
      );
    }

    const attached = await this.transactions.attachGatewayTransaction(transaction.id, payment.value.id);
    if (!isFinal(payment.value.status)) return ok(attached);
    return ok(
      await this.transactions.finalize(transaction.id, {
        status: payment.value.status,
        message: payment.value.message,
      }),
    );
  }
}

import type { DomainError } from '../../../shared/domain/domain-error.js';
import type { Result } from '../../../shared/domain/result.js';
import type { TransactionStatus } from './transaction.js';

/** What the browser needs to tokenize a card and show the legal terms. */
export interface PaymentClientConfig {
  readonly publicKey: string;
  readonly tokenizationUrl: string;
  readonly acceptanceToken: string;
  readonly termsUrl: string;
  readonly personalDataToken: string;
  readonly personalDataUrl: string;
}

export interface CardPaymentRequest {
  readonly reference: string;
  readonly amountInCents: number;
  readonly currency: string;
  readonly cardToken: string;
  readonly acceptanceToken: string;
  readonly personalDataToken: string;
  readonly customer: { readonly email: string; readonly fullName: string; readonly phone: string };
  readonly shipping: {
    readonly recipientName: string;
    readonly phone: string;
    readonly address: string;
    readonly city: string;
    readonly region: string;
  };
}

export interface GatewayPayment {
  readonly id: string;
  readonly status: TransactionStatus;
  readonly message: string | null;
}

/** Output port to the payment provider. The domain never knows which provider it is. */
export interface PaymentGateway {
  getClientConfig(): Promise<Result<PaymentClientConfig, DomainError>>;
  createCardPayment(request: CardPaymentRequest): Promise<Result<GatewayPayment, DomainError>>;
  getPayment(gatewayTransactionId: string): Promise<Result<GatewayPayment, DomainError>>;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

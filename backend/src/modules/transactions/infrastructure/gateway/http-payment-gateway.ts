import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { DomainError, gatewayError } from '../../../../shared/domain/domain-error.js';
import { err, map, ok, Result } from '../../../../shared/domain/result.js';
import type {
  CardPaymentRequest,
  GatewayPayment,
  PaymentClientConfig,
  PaymentGateway,
} from '../../domain/payment-gateway.js';
import type { TransactionStatus } from '../../domain/transaction.js';

export interface PaymentGatewayConfig {
  baseUrl: string;
  publicKey: string;
  privateKey: string;
  integritySecret: string;
  timeoutMs: number;
}

type FetchFn = typeof fetch;

interface GatewayTransactionData {
  id: string;
  status: string;
  status_message?: string | null;
}

interface MerchantData {
  presigned_acceptance: { acceptance_token: string; permalink: string };
  presigned_personal_data_auth: { acceptance_token: string; permalink: string };
}

const KNOWN_STATUSES: readonly TransactionStatus[] = ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'];

/** SHA-256 of reference + amount + currency + integrity secret, required by the gateway. */
export const integritySignature = (
  reference: string,
  amountInCents: number,
  currency: string,
  secret: string,
): string => createHash('sha256').update(`${reference}${amountInCents}${currency}${secret}`).digest('hex');

/** Colombian mobile numbers go to the gateway with the country code. */
export const toInternationalPhone = (phone: string): string =>
  /^3\d{9}$/.test(phone) ? `57${phone}` : phone;

export const toGatewayPayment = (data: GatewayTransactionData): GatewayPayment => {
  const status = KNOWN_STATUSES.includes(data.status as TransactionStatus)
    ? (data.status as TransactionStatus)
    : 'ERROR';
  return {
    id: data.id,
    status,
    message:
      data.status_message ??
      (status === 'ERROR' && data.status !== 'ERROR' ? `Unknown status ${data.status}` : null),
  };
};

/** Driven adapter: card payments through the provider's REST API (sandbox or production by URL). */
export class HttpPaymentGateway implements PaymentGateway {
  private readonly logger = new Logger(HttpPaymentGateway.name);

  constructor(
    private readonly config: PaymentGatewayConfig,
    private readonly fetchFn: FetchFn = fetch,
  ) {}

  async getClientConfig(): Promise<Result<PaymentClientConfig, DomainError>> {
    const result = await this.request<MerchantData>(`/merchants/${this.config.publicKey}`);
    return map(result, (merchant) => ({
      publicKey: this.config.publicKey,
      tokenizationUrl: `${this.config.baseUrl}/tokens/cards`,
      acceptanceToken: merchant.presigned_acceptance.acceptance_token,
      termsUrl: merchant.presigned_acceptance.permalink,
      personalDataToken: merchant.presigned_personal_data_auth.acceptance_token,
      personalDataUrl: merchant.presigned_personal_data_auth.permalink,
    }));
  }

  async createCardPayment(request: CardPaymentRequest): Promise<Result<GatewayPayment, DomainError>> {
    const phone = toInternationalPhone(request.customer.phone);
    const result = await this.request<GatewayTransactionData>('/transactions', {
      method: 'POST',
      headers: this.privateAuth(),
      body: JSON.stringify({
        reference: request.reference,
        amount_in_cents: request.amountInCents,
        currency: request.currency,
        signature: integritySignature(
          request.reference,
          request.amountInCents,
          request.currency,
          this.config.integritySecret,
        ),
        acceptance_token: request.acceptanceToken,
        accept_personal_auth: request.personalDataToken,
        customer_email: request.customer.email,
        customer_data: { full_name: request.customer.fullName, phone_number: phone },
        payment_method: { type: 'CARD', token: request.cardToken, installments: 1 },
        shipping_address: {
          address_line_1: request.shipping.address,
          city: request.shipping.city,
          region: request.shipping.region,
          country: 'CO',
          name: request.shipping.recipientName,
          phone_number: toInternationalPhone(request.shipping.phone),
        },
      }),
    });
    return map(result, toGatewayPayment);
  }

  async getPayment(gatewayTransactionId: string): Promise<Result<GatewayPayment, DomainError>> {
    const result = await this.request<GatewayTransactionData>(
      `/transactions/${encodeURIComponent(gatewayTransactionId)}`,
      { headers: this.privateAuth() },
    );
    return map(result, toGatewayPayment);
  }

  private privateAuth(): Record<string, string> {
    return { Authorization: `Bearer ${this.config.privateKey}` };
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<Result<T, DomainError>> {
    try {
      const response = await this.fetchFn(`${this.config.baseUrl}${path}`, {
        ...init,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...init.headers },
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
      const body = (await response.json().catch(() => ({}))) as {
        data?: T;
        error?: { type?: string; reason?: string; messages?: Record<string, unknown> };
      };
      if (!response.ok || !body.data) {
        // Field names only (e.g. "payment_method.token"): never values, which may be sensitive.
        const fields = Object.keys(body.error?.messages ?? {});
        const reason =
          (body.error?.reason ?? body.error?.type ?? 'unexpected response') +
          (fields.length ? ` [${fields.join(', ')}]` : '');
        // Never log request bodies: they carry tokens and personal data.
        this.logger.warn(
          `Gateway ${init.method ?? 'GET'} ${path.split('/')[1]} failed: ${response.status} ${reason}`,
        );
        return err(gatewayError(`Payment gateway rejected the request (${response.status}: ${reason})`));
      }
      return ok(body.data);
    } catch (error) {
      const reason = error instanceof Error ? error.name : 'unknown';
      this.logger.warn(`Gateway ${path.split('/')[1]} unreachable: ${reason}`);
      return err(gatewayError('Payment gateway unavailable'));
    }
  }
}

import { ConfigService } from '@nestjs/config';
import type { PaymentGatewayConfig } from '../modules/transactions/infrastructure/gateway/http-payment-gateway.js';

export const buildPaymentGatewayConfig = (config: ConfigService): PaymentGatewayConfig => ({
  baseUrl: config.getOrThrow<string>('PAYMENT_GATEWAY_URL').replace(/\/$/, ''),
  publicKey: config.getOrThrow<string>('PAYMENT_PUBLIC_KEY'),
  privateKey: config.getOrThrow<string>('PAYMENT_PRIVATE_KEY'),
  integritySecret: config.getOrThrow<string>('PAYMENT_INTEGRITY_SECRET'),
  timeoutMs: Number(config.get<string>('PAYMENT_TIMEOUT_MS') ?? 10_000),
});

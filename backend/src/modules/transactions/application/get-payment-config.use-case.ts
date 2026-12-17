import { Inject, Injectable } from '@nestjs/common';
import type { DomainError } from '../../../shared/domain/domain-error.js';
import type { Result } from '../../../shared/domain/result.js';
import type { PaymentClientConfig, PaymentGateway } from '../domain/payment-gateway.js';
import { PAYMENT_GATEWAY } from '../domain/payment-gateway.js';

@Injectable()
export class GetPaymentConfigUseCase {
  constructor(@Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway) {}

  execute(): Promise<Result<PaymentClientConfig, DomainError>> {
    return this.gateway.getClientConfig();
  }
}

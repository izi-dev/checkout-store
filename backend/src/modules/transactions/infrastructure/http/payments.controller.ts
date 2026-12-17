import { Controller, Get } from '@nestjs/common';
import { ApiBadGatewayResponse, ApiOkResponse, ApiProperty, ApiTags } from '@nestjs/swagger';
import { map } from '../../../../shared/domain/result.js';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result-to-http.js';
import { GetPaymentConfigUseCase } from '../../application/get-payment-config.use-case.js';
import type { PaymentClientConfig } from '../../domain/payment-gateway.js';

export class PaymentConfigResponse {
  @ApiProperty({ description: 'Public key: safe to expose, only tokenizes cards' }) publicKey: string;
  @ApiProperty() tokenizationUrl: string;
  @ApiProperty() acceptanceToken: string;
  @ApiProperty() termsUrl: string;
  @ApiProperty() personalDataToken: string;
  @ApiProperty() personalDataUrl: string;

  static from(config: PaymentClientConfig): PaymentConfigResponse {
    return Object.assign(new PaymentConfigResponse(), config);
  }
}

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly getPaymentConfig: GetPaymentConfigUseCase) {}

  /** Everything the browser needs to tokenize a card and accept the terms. No secrets. */
  @Get('config')
  @ApiOkResponse({ type: PaymentConfigResponse })
  @ApiBadGatewayResponse({ description: 'Payment gateway unavailable' })
  async config(): Promise<PaymentConfigResponse> {
    return unwrapOrThrow(map(await this.getPaymentConfig.execute(), PaymentConfigResponse.from));
  }
}

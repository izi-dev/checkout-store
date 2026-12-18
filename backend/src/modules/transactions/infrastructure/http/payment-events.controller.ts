import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { map } from '../../../../shared/domain/result.js';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result-to-http.js';
import { HandlePaymentEventUseCase } from '../../application/handle-payment-event.use-case.js';
import type { PaymentEventOutcome } from '../../domain/payment-event.js';

export class PaymentEventResponse {
  @ApiProperty() received: boolean;
  @ApiProperty({ enum: ['FINALIZED', 'ALREADY_FINAL', 'STILL_PENDING', 'UNKNOWN_TRANSACTION', 'IGNORED'] })
  outcome: PaymentEventOutcome;
}

@ApiTags('payments')
@Controller('payments')
export class PaymentEventsController {
  constructor(private readonly handlePaymentEvent: HandlePaymentEventUseCase) {}

  /**
   * Events URL to register in the gateway dashboard. The body is read as-is (no DTO whitelist)
   * because the gateway sends many fields; it is trusted only after the checksum matches.
   */
  @Post('events')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Payment gateway webhook (transaction.updated), signed with PAYMENT_EVENTS_SECRET',
  })
  @ApiOkResponse({ type: PaymentEventResponse })
  @ApiBadRequestResponse({ description: 'Malformed event' })
  @ApiUnauthorizedResponse({ description: 'Invalid signature or events secret not configured' })
  async receive(@Body() body: unknown): Promise<PaymentEventResponse> {
    return unwrapOrThrow(
      map(await this.handlePaymentEvent.execute(body), (outcome) => ({ received: true, outcome })),
    );
  }
}

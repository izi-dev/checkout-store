import { ApiProperty } from '@nestjs/swagger';
import type { Quote } from '../../domain/quote.js';

export class QuoteResponse {
  @ApiProperty({ format: 'uuid' }) productId: string;
  @ApiProperty() quantity: number;
  @ApiProperty({ example: 'COP' }) currency: string;
  @ApiProperty({ description: 'Unit price in cents' }) unitPriceInCents: number;
  @ApiProperty({ description: 'Unit price × quantity, in cents' }) productAmountInCents: number;
  @ApiProperty({ description: 'Fee charged on every order, in cents' }) baseFeeInCents: number;
  @ApiProperty({ description: 'Delivery fee, in cents' }) deliveryFeeInCents: number;
  @ApiProperty({ description: 'Amount to charge, in cents' }) totalInCents: number;

  static from(quote: Quote): QuoteResponse {
    return Object.assign(new QuoteResponse(), quote);
  }
}

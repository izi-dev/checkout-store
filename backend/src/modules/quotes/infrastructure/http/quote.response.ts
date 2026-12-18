import { ApiProperty } from '@nestjs/swagger';
import type { Quote } from '../../domain/quote.js';

export class QuoteLineResponse {
  @ApiProperty({ format: 'uuid' }) productId: string;
  @ApiProperty({ example: 'Audífonos inalámbricos Pulse' }) productName: string;
  @ApiProperty({ example: 2 }) quantity: number;
  @ApiProperty({ description: 'Unit price in cents' }) unitPriceInCents: number;
  @ApiProperty({ description: 'Unit price × quantity, in cents' }) amountInCents: number;
}

export class QuoteResponse {
  @ApiProperty({ type: [QuoteLineResponse] }) lines: QuoteLineResponse[];
  @ApiProperty({ description: 'Total units in the order' }) itemCount: number;
  @ApiProperty({ example: 'COP' }) currency: string;
  @ApiProperty({ description: 'Sum of the lines, in cents' }) productAmountInCents: number;
  @ApiProperty({ description: 'Fee charged once per order, in cents' }) baseFeeInCents: number;
  @ApiProperty({ description: 'Delivery fee, in cents' }) deliveryFeeInCents: number;
  @ApiProperty({ description: 'Amount to charge, in cents' }) totalInCents: number;

  static from(quote: Quote): QuoteResponse {
    return Object.assign(new QuoteResponse(), { ...quote, lines: quote.lines.map((line) => ({ ...line })) });
  }
}

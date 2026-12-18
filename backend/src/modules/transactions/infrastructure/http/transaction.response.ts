import { ApiProperty } from '@nestjs/swagger';
import type { Transaction, TransactionStatus } from '../../domain/transaction.js';

class TransactionDeliveryResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: ['AWAITING_PAYMENT', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED'] })
  status: string;
}

class TransactionItemResponse {
  @ApiProperty({ format: 'uuid' }) productId: string;
  @ApiProperty() productName: string;
  @ApiProperty() quantity: number;
  @ApiProperty() unitPriceInCents: number;
  @ApiProperty() amountInCents: number;
}

export class TransactionResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'CS-M4XQ2Z-1A2B3C4D', description: 'Transaction number for the customer' })
  reference: string;
  @ApiProperty({ enum: ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'] })
  status: TransactionStatus;
  @ApiProperty({ nullable: true, type: String }) statusMessage: string | null;
  @ApiProperty({ type: [TransactionItemResponse] }) items: TransactionItemResponse[];
  @ApiProperty() currency: string;
  @ApiProperty() productAmountInCents: number;
  @ApiProperty() baseFeeInCents: number;
  @ApiProperty() deliveryFeeInCents: number;
  @ApiProperty() totalInCents: number;
  @ApiProperty({ type: TransactionDeliveryResponse })
  delivery: TransactionDeliveryResponse;
  @ApiProperty() createdAt: string;

  static from(transaction: Transaction): TransactionResponse {
    return Object.assign(new TransactionResponse(), {
      id: transaction.id,
      reference: transaction.reference,
      status: transaction.status,
      statusMessage: transaction.statusMessage,
      items: transaction.items.map((item) => ({ ...item })),
      currency: transaction.currency,
      productAmountInCents: transaction.productAmountInCents,
      baseFeeInCents: transaction.baseFeeInCents,
      deliveryFeeInCents: transaction.deliveryFeeInCents,
      totalInCents: transaction.totalInCents,
      delivery: { ...transaction.delivery },
      createdAt: transaction.createdAt.toISOString(),
    });
  }
}

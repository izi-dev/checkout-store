import type { OrderItem, QuoteLine } from '../quote';

export type TransactionStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';

export interface TransactionView {
  id: string;
  reference: string;
  status: TransactionStatus;
  statusMessage: string | null;
  items: QuoteLine[];
  currency: string;
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  delivery: { id: string; status: string };
  createdAt: string;
}

export interface CreateTransactionRequest {
  items: OrderItem[];
  customer: { fullName: string; email: string; phone: string };
  delivery: { address: string; city: string; region: string };
  cardToken: string;
  /** The checkbox in the summary; the API fetches fresh acceptance tokens itself. */
  termsAccepted: true;
}

export const isFinal = (status: TransactionStatus): boolean => status !== 'PENDING';

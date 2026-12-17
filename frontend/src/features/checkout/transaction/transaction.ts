export type TransactionStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';

export interface TransactionView {
  id: string;
  reference: string;
  status: TransactionStatus;
  statusMessage: string | null;
  productId: string;
  quantity: number;
  currency: string;
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  delivery: { id: string; status: string };
  createdAt: string;
}

export interface CreateTransactionRequest {
  productId: string;
  quantity: number;
  customer: { fullName: string; email: string; phone: string };
  delivery: { address: string; city: string; region: string };
  cardToken: string;
  /** The checkbox in the summary; the API fetches fresh acceptance tokens itself. */
  termsAccepted: true;
}

export const isFinal = (status: TransactionStatus): boolean => status !== 'PENDING';

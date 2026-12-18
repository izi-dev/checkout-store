import { getJson, postJson } from '../../../shared/http/httpClient';
import type { CreateTransactionRequest, TransactionView } from './transaction';

export const transactionApi = {
  create: (request: CreateTransactionRequest, idempotencyKey: string): Promise<TransactionView> =>
    postJson<TransactionView>('/transactions', request, { 'Idempotency-Key': idempotencyKey }),
  get: (id: string): Promise<TransactionView> =>
    getJson<TransactionView>(`/transactions/${encodeURIComponent(id)}`),
};

import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { RootState } from '../../../app/store';
import { HttpError } from '../../../shared/http/httpClient';
import { newId } from '../../../shared/utils/id';
import { selectOrderItems } from '../../cart/cartSlice';
import { checkoutReset, paymentStarted, paymentSubmitted } from '../checkoutSlice';
import type { TransactionView } from './transaction';
import { transactionApi } from './transactionApi';

export interface RequestError {
  status: number | null;
  message: string;
}

export interface TransactionState {
  data: TransactionView | null;
  paying: boolean;
  payError: RequestError | null;
  refreshFailed: boolean;
}

export const initialTransactionState: TransactionState = {
  data: null,
  paying: false,
  payError: null,
  refreshFailed: false,
};

const toRequestError = (error: unknown): RequestError => ({
  status: error instanceof HttpError ? error.status : null,
  message: error instanceof Error ? error.message : 'Unknown error',
});

/**
 * Step 5 of the business flow: create the transaction (PENDING) in our API, which
 * charges the card through the gateway. Card data never leaves the browser: only its token.
 */
export const payOrder = createAsyncThunk<
  TransactionView,
  void,
  { state: RootState; rejectValue: RequestError }
>('transaction/pay', async (_, { getState, dispatch, rejectWithValue }) => {
  const { checkout } = getState();
  const items = selectOrderItems(getState());
  if (items.length === 0 || !checkout.card || !checkout.delivery) {
    return rejectWithValue({ status: null, message: 'Checkout incomplete' });
  }

  dispatch(paymentStarted(newId()));
  const idempotencyKey = getState().checkout.idempotencyKey!;
  const { delivery } = checkout;

  try {
    const transaction = await transactionApi.create(
      {
        items,
        customer: { fullName: delivery.fullName, email: delivery.email, phone: delivery.phone },
        delivery: { address: delivery.address, city: delivery.city, region: delivery.region },
        cardToken: checkout.card.token,
        // Only dispatched from the summary once the terms checkbox is ticked.
        termsAccepted: true,
      },
      idempotencyKey,
    );
    dispatch(paymentSubmitted(transaction.id));
    return transaction;
  } catch (error) {
    return rejectWithValue(toRequestError(error));
  }
});

export const refreshTransaction = createAsyncThunk('transaction/refresh', (id: string) =>
  transactionApi.get(id),
);

const transactionSlice = createSlice({
  name: 'transaction',
  initialState: initialTransactionState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(payOrder.pending, (state) => {
        state.paying = true;
        state.payError = null;
      })
      .addCase(payOrder.fulfilled, (state, action) => {
        state.paying = false;
        state.data = action.payload;
      })
      .addCase(payOrder.rejected, (state, action) => {
        state.paying = false;
        state.payError = action.payload ?? { status: null, message: 'Unknown error' };
      })
      .addCase(refreshTransaction.fulfilled, (state, action) => {
        state.data = action.payload;
        state.refreshFailed = false;
      })
      .addCase(refreshTransaction.rejected, (state) => {
        state.refreshFailed = true;
      })
      .addCase(checkoutReset, () => initialTransactionState);
  },
});

export const transactionReducer = transactionSlice.reducer;

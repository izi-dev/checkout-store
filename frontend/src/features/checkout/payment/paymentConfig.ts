import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { getJson } from '../../../shared/http/httpClient';
import type { LoadStatus } from '../../products/productsSlice';

/** Served by our API: public key, tokenization URL and the legal acceptance tokens. */
export interface PaymentConfig {
  publicKey: string;
  tokenizationUrl: string;
  acceptanceToken: string;
  termsUrl: string;
  personalDataToken: string;
  personalDataUrl: string;
}

export const paymentConfigApi = {
  get: (): Promise<PaymentConfig> => getJson<PaymentConfig>('/payments/config'),
};

export interface PaymentConfigState {
  data: PaymentConfig | null;
  status: LoadStatus;
}

const initialState: PaymentConfigState = { data: null, status: 'idle' };

export const loadPaymentConfig = createAsyncThunk('paymentConfig/load', () => paymentConfigApi.get());

const paymentConfigSlice = createSlice({
  name: 'paymentConfig',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadPaymentConfig.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(loadPaymentConfig.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.data = action.payload;
      })
      .addCase(loadPaymentConfig.rejected, (state) => {
        state.status = 'failed';
      });
  },
});

export const paymentConfigReducer = paymentConfigSlice.reducer;

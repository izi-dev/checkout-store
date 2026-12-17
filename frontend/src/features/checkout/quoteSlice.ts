import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { HttpError } from '../../shared/http/httpClient';
import type { LoadStatus } from '../products/productsSlice';
import type { Quote } from './quote';
import { quoteApi } from './quoteApi';

export interface QuoteRequest {
  productId: string;
  quantity: number;
}

export interface QuoteError {
  status: number | null;
  message: string;
}

export interface QuoteState {
  data: Quote | null;
  status: LoadStatus;
  error: QuoteError | null;
  /** Which productId:quantity the data/status belong to. */
  key: string | null;
}

export const initialQuoteState: QuoteState = { data: null, status: 'idle', error: null, key: null };

export const quoteKey = ({ productId, quantity }: QuoteRequest): string => `${productId}:${quantity}`;

export const loadQuote = createAsyncThunk<Quote, QuoteRequest, { rejectValue: QuoteError }>(
  'quote/load',
  async ({ productId, quantity }, { rejectWithValue }) => {
    try {
      return await quoteApi.get(productId, quantity);
    } catch (error) {
      return rejectWithValue({
        status: error instanceof HttpError ? error.status : null,
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  },
);

const quoteSlice = createSlice({
  name: 'quote',
  initialState: initialQuoteState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadQuote.pending, (state, action) => {
        state.status = 'loading';
        state.error = null;
        state.data = null;
        state.key = quoteKey(action.meta.arg);
      })
      .addCase(loadQuote.fulfilled, (state, action) => {
        // Ignore responses for a request that is no longer the current one.
        if (state.key !== quoteKey(action.meta.arg)) return;
        state.status = 'succeeded';
        state.data = action.payload;
      })
      .addCase(loadQuote.rejected, (state, action) => {
        if (state.key !== quoteKey(action.meta.arg)) return;
        state.status = 'failed';
        state.error = action.payload ?? { status: null, message: 'Unknown error' };
      });
  },
});

export const quoteReducer = quoteSlice.reducer;

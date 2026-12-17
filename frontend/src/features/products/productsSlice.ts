import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { Product } from './product';
import { productsApi } from './productsApi';

export type LoadStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

export interface ProductsState {
  items: Product[];
  status: LoadStatus;
  error: string | null;
}

export const initialProductsState: ProductsState = { items: [], status: 'idle', error: null };

export const loadProducts = createAsyncThunk('products/load', () => productsApi.list());

const productsSlice = createSlice({
  name: 'products',
  initialState: initialProductsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadProducts.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadProducts.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(loadProducts.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message ?? 'No pudimos cargar los productos';
      });
  },
});

export const productsReducer = productsSlice.reducer;

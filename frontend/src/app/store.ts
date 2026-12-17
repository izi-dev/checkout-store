import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { checkoutReducer } from '../features/checkout/checkoutSlice';
import { paymentConfigReducer } from '../features/checkout/payment/paymentConfig';
import { quoteReducer } from '../features/checkout/quoteSlice';
import { transactionReducer } from '../features/checkout/transaction/transactionSlice';
import { productsReducer } from '../features/products/productsSlice';

const rootReducer = combineReducers({
  products: productsReducer,
  checkout: checkoutReducer,
  quote: quoteReducer,
  paymentConfig: paymentConfigReducer,
  transaction: transactionReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export const makeStore = (preloadedState?: Partial<RootState>) =>
  configureStore({ reducer: rootReducer, preloadedState });

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];

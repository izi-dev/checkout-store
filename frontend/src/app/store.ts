import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { checkoutReducer } from '../features/checkout/checkoutSlice';
import { quoteReducer } from '../features/checkout/quoteSlice';
import { productsReducer } from '../features/products/productsSlice';

const rootReducer = combineReducers({
  products: productsReducer,
  checkout: checkoutReducer,
  quote: quoteReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export const makeStore = (preloadedState?: Partial<RootState>) =>
  configureStore({ reducer: rootReducer, preloadedState });

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CardBrand } from './cardValidation';
import type { DeliveryInfo } from './deliveryValidation';

/** 1. product → 2. details (card + delivery) → 3. summary → 4. status → back to 1. */
export type CheckoutStep = 'product' | 'details' | 'summary' | 'status';

export const CHECKOUT_STEPS: readonly CheckoutStep[] = ['product', 'details', 'summary', 'status'];

/**
 * What we keep about the card: the gateway token and enough to show "VISA •••• 4242".
 * The full number and CVC never enter the store (nor localStorage).
 */
export interface CardSummary {
  token: string;
  brand: CardBrand;
  last4: string;
  holderName: string;
}

export interface CheckoutState {
  step: CheckoutStep;
  productId: string | null;
  quantity: number;
  delivery: DeliveryInfo | null;
  card: CardSummary | null;
  /** Generated before paying and kept until the checkout ends: retries never charge twice. */
  idempotencyKey: string | null;
  transactionId: string | null;
}

export const initialCheckoutState: CheckoutState = {
  step: 'product',
  productId: null,
  quantity: 1,
  delivery: null,
  card: null,
  idempotencyKey: null,
  transactionId: null,
};

export interface PaymentDetailsPayload {
  quantity: number;
  delivery: DeliveryInfo;
  card: CardSummary;
}

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState: initialCheckoutState,
  reducers: {
    checkoutStarted(state, action: PayloadAction<string>) {
      if (state.productId !== action.payload) {
        state.quantity = 1;
        state.card = null;
      }
      state.productId = action.payload;
      state.step = 'details';
    },
    checkoutCancelled(state) {
      state.step = 'product';
    },
    paymentDetailsSubmitted(state, action: PayloadAction<PaymentDetailsPayload>) {
      state.quantity = action.payload.quantity;
      state.delivery = action.payload.delivery;
      state.card = action.payload.card;
      state.idempotencyKey = null;
      state.step = 'summary';
    },
    paymentStarted(state, action: PayloadAction<string>) {
      state.idempotencyKey ??= action.payload;
    },
    paymentSubmitted(state, action: PayloadAction<string>) {
      state.transactionId = action.payload;
      state.step = 'status';
    },
    paymentDetailsEditRequested(state) {
      state.step = 'details';
    },
    checkoutReset() {
      return initialCheckoutState;
    },
  },
});

export const {
  checkoutStarted,
  checkoutCancelled,
  paymentDetailsSubmitted,
  paymentDetailsEditRequested,
  paymentStarted,
  paymentSubmitted,
  checkoutReset,
} = checkoutSlice.actions;

export const checkoutReducer = checkoutSlice.reducer;

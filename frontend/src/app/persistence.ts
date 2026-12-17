import {
  CHECKOUT_STEPS,
  type CheckoutState,
} from '../features/checkout/checkoutSlice';
import type { AppStore } from './store';

export const STORAGE_KEY = 'checkout-store/checkout/v2';

const isCheckoutState = (value: unknown): value is CheckoutState => {
  if (typeof value !== 'object' || value === null) return false;
  const state = value as Partial<CheckoutState>;
  return (
    CHECKOUT_STEPS.includes(state.step as CheckoutState['step']) &&
    typeof state.quantity === 'number' &&
    'productId' in state &&
    'idempotencyKey' in state &&
    'transactionId' in state &&
    (state.card == null || typeof state.card.token === 'string')
  );
};

/** Restores the checkout progress after a refresh. Corrupt or old data is ignored. */
export const loadCheckoutState = (storage: Storage = window.localStorage): CheckoutState | undefined => {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const parsed: unknown = JSON.parse(raw);
    return isCheckoutState(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Saves the checkout slice on every change. The slice never holds the card
 * number or CVC (only the gateway token), so they never reach localStorage.
 */
export const persistCheckout = (store: AppStore, storage: Storage = window.localStorage) => {
  let last = store.getState().checkout;
  return store.subscribe(() => {
    const current = store.getState().checkout;
    if (current === last) return;
    last = current;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Storage full or disabled (private mode): the app keeps working without persistence.
    }
  });
};

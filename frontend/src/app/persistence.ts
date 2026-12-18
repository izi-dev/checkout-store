import type { CartLine, CartState } from '../features/cart/cartSlice';
import { initialCartState } from '../features/cart/cartSlice';
import { CHECKOUT_STEPS, type CheckoutState } from '../features/checkout/checkoutSlice';
import type { AppStore, RootState } from './store';

/** v3: the checkout no longer holds a product, the cart does. Older data is ignored. */
export const STORAGE_KEY = 'checkout-store/checkout/v3';
export const CART_STORAGE_KEY = 'checkout-store/cart/v1';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isCheckoutState = (value: unknown): value is CheckoutState => {
  if (!isObject(value)) return false;
  const state = value as Partial<CheckoutState>;
  return (
    CHECKOUT_STEPS.includes(state.step as CheckoutState['step']) &&
    'idempotencyKey' in state &&
    'transactionId' in state &&
    (state.card == null || typeof state.card.token === 'string')
  );
};

const isCartLine = (value: unknown): value is CartLine =>
  isObject(value) &&
  typeof value.productId === 'string' &&
  typeof value.name === 'string' &&
  typeof value.imageUrl === 'string' &&
  Number.isInteger(value.priceInCents) &&
  Number.isInteger(value.stock) &&
  Number.isInteger(value.quantity) &&
  (value.quantity as number) > 0;

const read = (storage: Storage, key: string): unknown => {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
};

/** Restores the checkout progress and the cart after a refresh. Corrupt or old data is ignored. */
export const loadPersistedState = (storage: Storage = window.localStorage): Partial<RootState> => {
  const state: Partial<RootState> = {};
  const checkout = read(storage, STORAGE_KEY);
  if (isCheckoutState(checkout)) state.checkout = checkout;
  const lines = read(storage, CART_STORAGE_KEY);
  if (Array.isArray(lines))
    state.cart = { ...initialCartState, lines: lines.filter(isCartLine) } satisfies CartState;
  return state;
};

const write = (storage: Storage, key: string, value: unknown) => {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or disabled (private mode): the app keeps working without persistence.
  }
};

/**
 * Saves the checkout slice and the cart lines on every change. The checkout never
 * holds the card number or CVC (only the gateway token), so they never reach localStorage.
 */
export const persistState = (store: AppStore, storage: Storage = window.localStorage) => {
  let { checkout, cart } = store.getState();
  return store.subscribe(() => {
    const current = store.getState();
    if (current.checkout !== checkout) {
      checkout = current.checkout;
      write(storage, STORAGE_KEY, checkout);
    }
    if (current.cart.lines !== cart.lines) {
      cart = current.cart;
      write(storage, CART_STORAGE_KEY, cart.lines);
    }
  });
};

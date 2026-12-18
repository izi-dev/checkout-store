import { createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { checkoutStarted } from '../checkout/checkoutSlice';
import type { Product } from '../products/product';

/** Same limits as the API: at most 20 different products and 100 units of each. */
export const MAX_CART_LINES = 20;
export const MAX_LINE_QUANTITY = 100;

/**
 * A product in the cart. Name, price and image are a snapshot to draw the cart
 * instantly; the amount to charge always comes from the API quote.
 */
export interface CartLine {
  productId: string;
  name: string;
  brand: string;
  imageUrl: string;
  priceInCents: number;
  currency: string;
  stock: number;
  quantity: number;
}

export interface CartState {
  lines: CartLine[];
  isOpen: boolean;
  /** Last product added: drives the "added to cart" toast. Bumps on every add. */
  lastAdded: { productId: string; at: number } | null;
}

export const initialCartState: CartState = { lines: [], isOpen: false, lastAdded: null };

const maxFor = (line: Pick<CartLine, 'stock'>) => Math.min(line.stock, MAX_LINE_QUANTITY);
const clamp = (quantity: number, line: Pick<CartLine, 'stock'>) =>
  Math.max(1, Math.min(Math.trunc(quantity), maxFor(line)));

export const toCartLine = (product: Product, quantity: number): CartLine => ({
  productId: product.id,
  name: product.name,
  brand: product.brand,
  imageUrl: product.imageUrl,
  priceInCents: product.priceInCents,
  currency: product.currency,
  stock: product.stock,
  quantity,
});

const cartSlice = createSlice({
  name: 'cart',
  initialState: initialCartState,
  reducers: {
    itemAdded: {
      reducer(state, action: PayloadAction<{ product: Product; quantity: number; at: number }>) {
        const { product, quantity, at } = action.payload;
        if (product.stock < 1) return;
        const existing = state.lines.find((line) => line.productId === product.id);
        if (existing) {
          // Refresh the snapshot: price or stock may have changed since it was added.
          Object.assign(existing, toCartLine(product, existing.quantity));
          existing.quantity = clamp(existing.quantity + quantity, existing);
        } else {
          if (state.lines.length >= MAX_CART_LINES) return;
          state.lines.push(toCartLine(product, clamp(quantity, product)));
        }
        state.lastAdded = { productId: product.id, at };
      },
      prepare: (product: Product, quantity = 1) => ({ payload: { product, quantity, at: Date.now() } }),
    },
    quantityChanged(state, action: PayloadAction<{ productId: string; quantity: number }>) {
      const line = state.lines.find((item) => item.productId === action.payload.productId);
      if (line) line.quantity = clamp(action.payload.quantity, line);
    },
    itemRemoved(state, action: PayloadAction<string>) {
      state.lines = state.lines.filter((line) => line.productId !== action.payload);
    },
    cartCleared(state) {
      state.lines = [];
      state.lastAdded = null;
    },
    cartOpened(state) {
      state.isOpen = true;
    },
    cartClosed(state) {
      state.isOpen = false;
    },
    toastDismissed(state) {
      state.lastAdded = null;
    },
  },
  extraReducers: (builder) => {
    // The drawer gives way to the checkout.
    builder.addCase(checkoutStarted, (state) => {
      state.isOpen = false;
      state.lastAdded = null;
    });
  },
});

export const {
  itemAdded,
  quantityChanged,
  itemRemoved,
  cartCleared,
  cartOpened,
  cartClosed,
  toastDismissed,
} = cartSlice.actions;
export const cartReducer = cartSlice.reducer;

export const maxQuantity = maxFor;

type WithCart = { cart: CartState };
export const selectCartLines = (state: WithCart) => state.cart.lines;
export const selectCartCount = createSelector(selectCartLines, (lines) =>
  lines.reduce((sum, line) => sum + line.quantity, 0),
);
/** Estimated subtotal from the snapshot; the summary shows the API quote. */
export const selectCartSubtotal = createSelector(selectCartLines, (lines) =>
  lines.reduce((sum, line) => sum + line.priceInCents * line.quantity, 0),
);
/** What is sent to the API: only ids and quantities, never prices. */
export const selectOrderItems = createSelector(selectCartLines, (lines) =>
  lines.map(({ productId, quantity }) => ({ productId, quantity })),
);

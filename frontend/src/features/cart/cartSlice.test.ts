import { aCartLine, aProduct } from '../../../test/fixtures';
import { checkoutStarted } from '../checkout/checkoutSlice';
import {
  cartClosed,
  cartCleared,
  cartOpened,
  cartReducer,
  initialCartState,
  itemAdded,
  itemRemoved,
  MAX_CART_LINES,
  quantityChanged,
  selectCartCount,
  selectCartSubtotal,
  selectOrderItems,
  toastDismissed,
  type CartState,
} from './cartSlice';

const reduce = (...actions: Parameters<typeof cartReducer>[1][]) =>
  actions.reduce<CartState>((state, action) => cartReducer(state, action), initialCartState);

describe('cartSlice', () => {
  it('adds a product as a line with a snapshot to draw the cart', () => {
    const state = reduce(itemAdded(aProduct()));
    expect(state.lines).toEqual([aCartLine()]);
    expect(state.lastAdded).toEqual({ productId: 'p-1', at: expect.any(Number) });
  });

  it('adds up units of the same product, capped at stock, and refreshes its snapshot', () => {
    const state = reduce(
      itemAdded(aProduct({ stock: 3 }), 2),
      itemAdded(aProduct({ stock: 3, priceInCents: 1_000 }), 5),
    );
    expect(state.lines).toEqual([aCartLine({ stock: 3, priceInCents: 1_000, quantity: 3 })]);
  });

  it('ignores sold out products and stops at the line limit', () => {
    expect(reduce(itemAdded(aProduct({ stock: 0 }))).lines).toEqual([]);
    const full = reduce(
      ...Array.from({ length: MAX_CART_LINES + 1 }, (_, index) => itemAdded(aProduct({ id: `p-${index}` }))),
    );
    expect(full.lines).toHaveLength(MAX_CART_LINES);
  });

  it('changes quantities between 1 and the stock (max 100), and removes lines', () => {
    let state = reduce(itemAdded(aProduct({ stock: 500 })));
    state = cartReducer(state, quantityChanged({ productId: 'p-1', quantity: 250 }));
    expect(state.lines[0].quantity).toBe(100);
    state = cartReducer(state, quantityChanged({ productId: 'p-1', quantity: 0 }));
    expect(state.lines[0].quantity).toBe(1);
    state = cartReducer(state, quantityChanged({ productId: 'nope', quantity: 5 }));
    expect(state.lines[0].quantity).toBe(1);
    state = cartReducer(state, itemRemoved('p-1'));
    expect(state.lines).toEqual([]);
  });

  it('opens, closes, dismisses the toast, clears, and gives way to the checkout', () => {
    let state = reduce(itemAdded(aProduct()), cartOpened());
    expect(state.isOpen).toBe(true);
    expect(cartReducer(state, cartClosed()).isOpen).toBe(false);
    expect(cartReducer(state, toastDismissed()).lastAdded).toBeNull();
    state = cartReducer(state, checkoutStarted());
    expect(state).toMatchObject({ isOpen: false, lastAdded: null, lines: [aCartLine()] });
    expect(cartReducer(state, cartCleared()).lines).toEqual([]);
  });

  it('derives count, subtotal and the items sent to the API (no prices)', () => {
    const cart = reduce(itemAdded(aProduct(), 2), itemAdded(aProduct({ id: 'p-2', priceInCents: 500 })));
    const state = { cart };
    expect(selectCartCount(state)).toBe(3);
    expect(selectCartSubtotal(state)).toBe(18_990_000 * 2 + 500);
    expect(selectOrderItems(state)).toEqual([
      { productId: 'p-1', quantity: 2 },
      { productId: 'p-2', quantity: 1 },
    ]);
  });
});

import { aCartLine, aCardSummary, aDelivery, aProduct } from '../../test/fixtures';
import { itemAdded, initialCartState } from '../features/cart/cartSlice';
import {
  checkoutStarted,
  initialCheckoutState,
  paymentDetailsSubmitted,
} from '../features/checkout/checkoutSlice';
import { CART_STORAGE_KEY, loadPersistedState, persistState, STORAGE_KEY } from './persistence';
import { makeStore } from './store';

describe('persistence', () => {
  beforeEach(() => localStorage.clear());

  it('restores a saved checkout and cart', () => {
    const checkout = { ...initialCheckoutState, step: 'summary' };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(checkout));
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify([aCartLine({ quantity: 2 })]));
    expect(loadPersistedState()).toEqual({
      checkout,
      cart: { ...initialCartState, lines: [aCartLine({ quantity: 2 })] },
    });
  });

  it.each([
    ['nothing saved', null],
    ['invalid JSON', '{oops'],
    ['unknown step', JSON.stringify({ ...initialCheckoutState, step: 'hacked' })],
    ['not an object', JSON.stringify('summary')],
    [
      'a v1 checkout without payment fields',
      JSON.stringify({ step: 'summary', quantity: 1, productId: 'p-1' }),
    ],
    [
      'a card without token',
      JSON.stringify({ ...initialCheckoutState, card: { brand: 'VISA', last4: '4242' } }),
    ],
  ])('ignores a checkout with %s', (_case, raw) => {
    if (raw !== null) localStorage.setItem(STORAGE_KEY, raw);
    expect(loadPersistedState().checkout).toBeUndefined();
  });

  it('keeps only valid cart lines and ignores a cart that is not a list', () => {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([aCartLine(), { productId: 'x' }, aCartLine({ productId: 'p-2', quantity: 0 }), null]),
    );
    expect(loadPersistedState().cart?.lines).toEqual([aCartLine()]);

    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ lines: [] }));
    expect(loadPersistedState().cart).toBeUndefined();
  });

  it('saves the checkout and the cart, never the card number or CVC', () => {
    const store = makeStore();
    const unsubscribe = persistState(store);

    store.dispatch(itemAdded(aProduct(), 2));
    store.dispatch(checkoutStarted());
    store.dispatch(paymentDetailsSubmitted({ delivery: aDelivery(), card: aCardSummary() }));

    const raw = localStorage.getItem(STORAGE_KEY)!;
    expect(JSON.parse(raw)).toMatchObject({ step: 'summary', card: { last4: '4242' } });
    expect(raw).not.toMatch(/4242 ?4242 ?4242 ?4242|cvc/i);
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!)).toEqual([aCartLine({ quantity: 2 })]);
    unsubscribe();
  });

  it('does not write when nothing persisted changes, and survives storage errors', () => {
    const storage = {
      setItem: jest.fn(() => {
        throw new Error('QuotaExceeded');
      }),
    } as unknown as Storage;
    const store = makeStore();
    persistState(store, storage);

    store.dispatch({ type: 'unrelated/action' });
    expect(storage.setItem).not.toHaveBeenCalled();

    expect(() => store.dispatch(checkoutStarted())).not.toThrow();
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });
});

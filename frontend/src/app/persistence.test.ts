import { aCardSummary, aDelivery } from '../../test/fixtures';
import { checkoutStarted, initialCheckoutState, paymentDetailsSubmitted } from '../features/checkout/checkoutSlice';
import { loadCheckoutState, persistCheckout, STORAGE_KEY } from './persistence';
import { makeStore } from './store';

describe('checkout persistence', () => {
  beforeEach(() => localStorage.clear());

  it('restores a saved checkout', () => {
    const saved = { ...initialCheckoutState, step: 'summary', productId: 'p-1' };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    expect(loadCheckoutState()).toEqual(saved);
  });

  it.each([
    ['nothing saved', null],
    ['invalid JSON', '{oops'],
    ['unknown step', JSON.stringify({ ...initialCheckoutState, step: 'hacked' })],
    ['not an object', JSON.stringify('summary')],
    ['a v1 checkout without payment fields', JSON.stringify({ step: 'summary', quantity: 1, productId: 'p-1' })],
    ['a card without token', JSON.stringify({ ...initialCheckoutState, card: { brand: 'VISA', last4: '4242' } })],
  ])('ignores %s', (_case, raw) => {
    if (raw !== null) localStorage.setItem(STORAGE_KEY, raw);
    expect(loadCheckoutState()).toBeUndefined();
  });

  it('saves checkout changes and never the card number or CVC', () => {
    const store = makeStore();
    const unsubscribe = persistCheckout(store);

    store.dispatch(checkoutStarted('p-1'));
    store.dispatch(
      paymentDetailsSubmitted({ quantity: 1, delivery: aDelivery(), card: aCardSummary() }),
    );

    const raw = localStorage.getItem(STORAGE_KEY)!;
    expect(JSON.parse(raw)).toMatchObject({ step: 'summary', card: { last4: '4242' } });
    expect(raw).not.toMatch(/4242 ?4242 ?4242 ?4242|cvc/i);
    unsubscribe();
  });

  it('does not write when other slices change, and survives storage errors', () => {
    const storage = { setItem: jest.fn(() => { throw new Error('QuotaExceeded'); }) } as unknown as Storage;
    const store = makeStore();
    persistCheckout(store, storage);

    store.dispatch({ type: 'products/load/pending' });
    expect(storage.setItem).not.toHaveBeenCalled();

    expect(() => store.dispatch(checkoutStarted('p-1'))).not.toThrow();
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });
});

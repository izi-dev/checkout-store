import { makeStore } from '../../../app/store';
import { aCardSummary, aCartLine, aDelivery, aPaymentConfig, aTransaction } from '../../../../test/fixtures';
import { initialCartState } from '../../cart/cartSlice';
import { HttpError } from '../../../shared/http/httpClient';
import { initialCheckoutState } from '../checkoutSlice';
import { transactionApi } from './transactionApi';
import { isFinal } from './transaction';
import { payOrder } from './transactionSlice';

const readyStore = () =>
  makeStore({
    cart: {
      ...initialCartState,
      lines: [aCartLine({ quantity: 2 }), aCartLine({ productId: 'p-2', name: 'Reloj', priceInCents: 1 })],
    },
    checkout: { ...initialCheckoutState, step: 'summary', card: aCardSummary(), delivery: aDelivery() },
    paymentConfig: { data: aPaymentConfig(), status: 'succeeded' },
  });

describe('transaction slice', () => {
  afterEach(() => jest.restoreAllMocks());

  it('rejects paying an incomplete checkout without calling the API', async () => {
    const create = jest.spyOn(transactionApi, 'create');
    const store = makeStore();
    await store.dispatch(payOrder());
    expect(create).not.toHaveBeenCalled();
    expect(store.getState().transaction.payError).toEqual({ status: null, message: 'Checkout incomplete' });
  });

  it('sends only ids and quantities of the cart, the customer and the card token', async () => {
    const create = jest.spyOn(transactionApi, 'create').mockResolvedValue(aTransaction());
    const store = readyStore();
    await store.dispatch(payOrder());
    expect(create).toHaveBeenCalledWith(
      {
        items: [
          { productId: 'p-1', quantity: 2 },
          { productId: 'p-2', quantity: 1 },
        ],
        customer: { fullName: 'Ana Pérez', email: 'ana@example.com', phone: '3001234567' },
        delivery: { address: 'Calle 10 # 20-30', city: 'Medellín', region: 'Antioquia' },
        cardToken: 'tok_test_4242',
        termsAccepted: true,
      },
      store.getState().checkout.idempotencyKey,
    );
    expect(store.getState().checkout).toMatchObject({ step: 'status', transactionId: aTransaction().id });
  });

  it('stores the HTTP status of a failed payment', async () => {
    jest.spyOn(transactionApi, 'create').mockRejectedValue(new HttpError(409, 'Not enough stock'));
    const store = readyStore();
    await store.dispatch(payOrder());
    expect(store.getState().transaction).toMatchObject({
      paying: false,
      payError: { status: 409, message: 'Not enough stock' },
    });
    expect(store.getState().checkout.step).toBe('summary');
  });

  it('handles non-Error rejections', async () => {
    jest.spyOn(transactionApi, 'create').mockRejectedValue('boom');
    const store = readyStore();
    await store.dispatch(payOrder());
    expect(store.getState().transaction.payError).toEqual({ status: null, message: 'Unknown error' });
  });

  it('a new set of payment details starts a new idempotency key', async () => {
    jest.spyOn(transactionApi, 'create').mockRejectedValue(new Error('x'));
    const store = readyStore();
    await store.dispatch(payOrder());
    expect(store.getState().checkout.idempotencyKey).toEqual(expect.any(String));
    store.dispatch({
      type: 'checkout/paymentDetailsSubmitted',
      payload: { delivery: aDelivery(), card: aCardSummary() },
    });
    expect(store.getState().checkout.idempotencyKey).toBeNull();
  });

  it('classifies final statuses', () => {
    expect(isFinal(aTransaction().status)).toBe(false);
    expect(isFinal('DECLINED')).toBe(true);
  });
});

import { makeStore } from '../../../app/store';
import { aCardSummary, aDelivery, aPaymentConfig, aTransaction } from '../../../../test/fixtures';
import { HttpError } from '../../../shared/http/httpClient';
import { initialCheckoutState } from '../checkoutSlice';
import { transactionApi } from './transactionApi';
import { isFinal } from './transaction';
import { payOrder } from './transactionSlice';

const readyStore = () =>
  makeStore({
    checkout: {
      ...initialCheckoutState,
      step: 'summary',
      productId: 'p-1',
      card: aCardSummary(),
      delivery: aDelivery(),
    },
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
      payload: { quantity: 1, delivery: aDelivery(), card: aCardSummary() },
    });
    expect(store.getState().checkout.idempotencyKey).toBeNull();
  });

  it('classifies final statuses', () => {
    expect(isFinal(aTransaction().status)).toBe(false);
    expect(isFinal('DECLINED')).toBe(true);
  });
});

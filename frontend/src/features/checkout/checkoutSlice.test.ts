import { aCardSummary, aDelivery } from '../../../test/fixtures';
import {
  checkoutCancelled,
  checkoutReducer,
  checkoutReset,
  checkoutStarted,
  initialCheckoutState,
  paymentDetailsEditRequested,
  paymentDetailsSubmitted,
  paymentStarted,
  paymentSubmitted,
} from './checkoutSlice';

describe('checkoutSlice', () => {
  const details = { delivery: aDelivery(), card: aCardSummary() };

  it('starts the checkout from the cart', () => {
    expect(checkoutReducer(initialCheckoutState, checkoutStarted())).toEqual({
      ...initialCheckoutState,
      step: 'details',
    });
  });

  it('keeps delivery and card when the checkout is reopened', () => {
    const submitted = checkoutReducer(
      checkoutReducer(initialCheckoutState, checkoutStarted()),
      paymentDetailsSubmitted(details),
    );
    const reopened = checkoutReducer(checkoutReducer(submitted, checkoutCancelled()), checkoutStarted());
    expect(reopened).toMatchObject({ step: 'details', card: details.card, delivery: details.delivery });
  });

  it('moves between steps', () => {
    let state = checkoutReducer(initialCheckoutState, checkoutStarted());
    state = checkoutReducer(state, paymentDetailsSubmitted(details));
    expect(state.step).toBe('summary');
    state = checkoutReducer(state, paymentDetailsEditRequested());
    expect(state.step).toBe('details');
    state = checkoutReducer(state, checkoutCancelled());
    expect(state.step).toBe('product');
    expect(checkoutReducer(state, checkoutReset())).toEqual(initialCheckoutState);
  });

  it('keeps the first idempotency key of a payment attempt', () => {
    let state = checkoutReducer(initialCheckoutState, paymentStarted('key-1'));
    state = checkoutReducer(state, paymentStarted('key-2'));
    expect(state.idempotencyKey).toBe('key-1');
    state = checkoutReducer(state, paymentSubmitted('tx-1'));
    expect(state).toMatchObject({ step: 'status', transactionId: 'tx-1' });
  });
});

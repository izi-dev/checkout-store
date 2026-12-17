import { aCardSummary, aDelivery } from '../../../test/fixtures';
import {
  checkoutCancelled,
  checkoutReducer,
  checkoutReset,
  checkoutStarted,
  initialCheckoutState,
  paymentDetailsEditRequested,
  paymentDetailsSubmitted,
} from './checkoutSlice';

describe('checkoutSlice', () => {
  const details = { quantity: 2, delivery: aDelivery(), card: aCardSummary() };

  it('starts the checkout for a product', () => {
    expect(checkoutReducer(initialCheckoutState, checkoutStarted('p-1'))).toEqual({
      ...initialCheckoutState,
      step: 'details',
      productId: 'p-1',
    });
  });

  it('keeps quantity and card when reopening the same product, resets them for another', () => {
    const submitted = checkoutReducer(
      checkoutReducer(initialCheckoutState, checkoutStarted('p-1')),
      paymentDetailsSubmitted(details),
    );

    const same = checkoutReducer(submitted, checkoutStarted('p-1'));
    expect(same).toMatchObject({ quantity: 2, card: details.card, delivery: details.delivery });

    const other = checkoutReducer(submitted, checkoutStarted('p-2'));
    expect(other).toMatchObject({ productId: 'p-2', quantity: 1, card: null, delivery: details.delivery });
  });

  it('moves between steps', () => {
    let state = checkoutReducer(initialCheckoutState, checkoutStarted('p-1'));
    state = checkoutReducer(state, paymentDetailsSubmitted(details));
    expect(state.step).toBe('summary');
    state = checkoutReducer(state, paymentDetailsEditRequested());
    expect(state.step).toBe('details');
    state = checkoutReducer(state, checkoutCancelled());
    expect(state.step).toBe('product');
    expect(checkoutReducer(state, checkoutReset())).toEqual(initialCheckoutState);
  });
});

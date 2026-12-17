import { useCallback, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { Modal } from '../../shared/ui/Modal';
import {
  checkoutCancelled,
  checkoutReset,
  paymentDetailsEditRequested,
  paymentDetailsSubmitted,
  type PaymentDetailsPayload,
} from './checkoutSlice';
import { PaymentDetailsForm } from './PaymentDetailsForm';
import { PaymentSummary } from './PaymentSummary';
import { initialQuoteState, loadQuote, quoteKey, type QuoteState } from './quoteSlice';

const PENDING_QUOTE: QuoteState = { ...initialQuoteState, status: 'loading' };

/** Renders the checkout step the user is on, on top of the product page. */
export function CheckoutFlow() {
  const dispatch = useAppDispatch();
  const { step, productId, quantity, delivery, card } = useAppSelector((state) => state.checkout);
  const products = useAppSelector((state) => state.products);
  const quote = useAppSelector((state) => state.quote);
  const product = products.items.find((item) => item.id === productId);

  const productMissing = products.status === 'succeeded' && productId !== null && !product;

  // A restored checkout may point to a product that no longer exists: start over.
  useEffect(() => {
    if (productMissing) dispatch(checkoutReset());
  }, [dispatch, productMissing]);

  const cancel = useCallback(() => dispatch(checkoutCancelled()), [dispatch]);
  const edit = useCallback(() => dispatch(paymentDetailsEditRequested()), [dispatch]);
  const submit = useCallback(
    (details: PaymentDetailsPayload) => dispatch(paymentDetailsSubmitted(details)),
    [dispatch],
  );
  const requestQuote = useCallback(() => {
    if (productId) void dispatch(loadQuote({ productId, quantity }));
  }, [dispatch, productId, quantity]);

  // The API prices the order. Re-quote every time the summary opens: stock or fees may have changed.
  useEffect(() => {
    if (step === 'summary') requestQuote();
  }, [step, requestQuote]);

  if (!product) return null;

  if (step === 'details') {
    return (
      <Modal title="Pago con tarjeta de crédito" onClose={cancel}>
        <PaymentDetailsForm
          product={product}
          initialQuantity={quantity}
          initialDelivery={delivery}
          initialCard={card}
          onSubmit={submit}
          onCancel={cancel}
        />
      </Modal>
    );
  }

  if (step === 'summary' && card && delivery) {
    // Never show a quote that belongs to another product or quantity.
    const isCurrent = quote.key === quoteKey({ productId: product.id, quantity });
    return (
      <PaymentSummary
        product={product}
        quantity={quantity}
        card={card}
        delivery={delivery}
        quote={isCurrent ? quote : PENDING_QUOTE}
        onEdit={edit}
        onClose={cancel}
        onRetry={requestQuote}
      />
    );
  }

  return null;
}

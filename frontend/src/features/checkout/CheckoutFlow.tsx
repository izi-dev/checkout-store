import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { Modal } from '../../shared/ui/Modal';
import { cartCleared, cartOpened, selectCartLines, selectOrderItems } from '../cart/cartSlice';
import { refreshCatalog } from '../products/productQueries';
import type { CardBrand, CardForm } from './cardValidation';
import {
  checkoutCancelled,
  checkoutReset,
  paymentDetailsEditRequested,
  paymentDetailsSubmitted,
  type PaymentDetailsPayload,
} from './checkoutSlice';
import { tokenizeCard, TokenizationError } from './payment/cardTokenizer';
import { loadPaymentConfig } from './payment/paymentConfig';
import { PaymentDetailsForm } from './PaymentDetailsForm';
import { PaymentStatus } from './PaymentStatus';
import { PaymentSummary } from './PaymentSummary';
import { initialQuoteState, loadQuote, quoteKey, type QuoteState } from './quoteSlice';
import { payOrder } from './transaction/transactionSlice';
import { useTransactionPolling } from './transaction/useTransactionPolling';

const PENDING_QUOTE: QuoteState = { ...initialQuoteState, status: 'loading' };

/** Renders the checkout step the user is on, on top of the store. */
export function CheckoutFlow() {
  const dispatch = useAppDispatch();
  const { step, delivery, card, transactionId } = useAppSelector((state) => state.checkout);
  const lines = useAppSelector(selectCartLines);
  const items = useAppSelector(selectOrderItems);
  const quote = useAppSelector((state) => state.quote);
  const paymentConfig = useAppSelector((state) => state.paymentConfig);
  const transaction = useAppSelector((state) => state.transaction);
  const queryClient = useQueryClient();

  // Nothing to pay for (cart emptied in another tab, or old data): back to the store.
  const emptyCart = items.length === 0 && step !== 'status';
  useEffect(() => {
    if (emptyCart) dispatch(checkoutReset());
  }, [dispatch, emptyCart]);

  // Tokenization (details) and legal terms (summary) need the payment config.
  const needsPaymentConfig = step === 'details' || step === 'summary';
  useEffect(() => {
    if (needsPaymentConfig && paymentConfig.status === 'idle') void dispatch(loadPaymentConfig());
  }, [dispatch, needsPaymentConfig, paymentConfig.status]);

  const cancel = useCallback(() => dispatch(checkoutCancelled()), [dispatch]);
  const edit = useCallback(() => dispatch(paymentDetailsEditRequested()), [dispatch]);
  const reviewCart = useCallback(() => {
    dispatch(checkoutCancelled());
    dispatch(cartOpened());
  }, [dispatch]);
  const submit = useCallback(
    (details: PaymentDetailsPayload) => dispatch(paymentDetailsSubmitted(details)),
    [dispatch],
  );
  const requestQuote = useCallback(() => {
    if (items.length > 0) void dispatch(loadQuote(items));
  }, [dispatch, items]);
  const pay = useCallback(() => void dispatch(payOrder()), [dispatch]);
  const approved = transaction.data?.id === transactionId && transaction.data?.status === 'APPROVED';
  const finish = useCallback(() => {
    // Paid: the cart is done. Declined: keep it so the customer can try another card.
    if (approved) dispatch(cartCleared());
    dispatch(checkoutReset());
    // Back to the store with the stock updated (invalidates the cached catalogue).
    void refreshCatalog(queryClient);
  }, [approved, dispatch, queryClient]);

  const tokenize = useCallback(
    async (cardForm: CardForm, brand: CardBrand) => {
      let config = paymentConfig.data;
      if (!config) {
        try {
          config = await dispatch(loadPaymentConfig()).unwrap();
        } catch {
          throw new TokenizationError('No pudimos conectar con la pasarela de pagos. Intenta de nuevo.');
        }
      }
      return tokenizeCard(config, cardForm, brand);
    },
    [dispatch, paymentConfig.data],
  );

  // The API prices the order. Re-quote every time the summary opens: stock or fees may have changed.
  useEffect(() => {
    if (step === 'summary') requestQuote();
  }, [step, requestQuote]);

  const polling = useTransactionPolling(
    step === 'status' ? transactionId : null,
    transaction.data?.id === transactionId ? transaction.data?.status : undefined,
  );

  if (emptyCart) return null;

  if (step === 'details') {
    return (
      <Modal title="Envío y pago" onClose={cancel}>
        <PaymentDetailsForm
          lines={lines}
          initialDelivery={delivery}
          initialCard={card}
          onSubmit={submit}
          onCancel={cancel}
          tokenize={tokenize}
        />
      </Modal>
    );
  }

  if (step === 'summary' && card && delivery) {
    // Never show a quote that belongs to another cart.
    const isCurrent = quote.key === quoteKey(items);
    return (
      <PaymentSummary
        card={card}
        delivery={delivery}
        quote={isCurrent ? quote : PENDING_QUOTE}
        onEdit={edit}
        onReviewCart={reviewCart}
        onClose={cancel}
        onRetry={requestQuote}
        onPay={pay}
        terms={paymentConfig.data}
        paying={transaction.paying}
        payError={transaction.payError}
      />
    );
  }

  if (step === 'status' && delivery) {
    return (
      <PaymentStatus
        delivery={delivery}
        transaction={transaction.data?.id === transactionId ? transaction.data : null}
        exhausted={polling.exhausted}
        onCheckAgain={polling.checkAgain}
        onFinish={finish}
      />
    );
  }

  return null;
}

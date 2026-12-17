import { useCallback, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { Modal } from '../../shared/ui/Modal';
import { loadProducts } from '../products/productsSlice';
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

/** Renders the checkout step the user is on, on top of the product page. */
export function CheckoutFlow() {
  const dispatch = useAppDispatch();
  const { step, productId, quantity, delivery, card, transactionId } = useAppSelector(
    (state) => state.checkout,
  );
  const products = useAppSelector((state) => state.products);
  const quote = useAppSelector((state) => state.quote);
  const paymentConfig = useAppSelector((state) => state.paymentConfig);
  const transaction = useAppSelector((state) => state.transaction);
  const product = products.items.find((item) => item.id === productId);

  const productMissing = products.status === 'succeeded' && productId !== null && !product;

  // A restored checkout may point to a product that no longer exists: start over.
  useEffect(() => {
    if (productMissing) dispatch(checkoutReset());
  }, [dispatch, productMissing]);

  // Tokenization (details) and legal terms (summary) need the payment config.
  const needsPaymentConfig = step === 'details' || step === 'summary';
  useEffect(() => {
    if (needsPaymentConfig && paymentConfig.status === 'idle') void dispatch(loadPaymentConfig());
  }, [dispatch, needsPaymentConfig, paymentConfig.status]);

  const cancel = useCallback(() => dispatch(checkoutCancelled()), [dispatch]);
  const edit = useCallback(() => dispatch(paymentDetailsEditRequested()), [dispatch]);
  const submit = useCallback(
    (details: PaymentDetailsPayload) => dispatch(paymentDetailsSubmitted(details)),
    [dispatch],
  );
  const requestQuote = useCallback(() => {
    if (productId) void dispatch(loadQuote({ productId, quantity }));
  }, [dispatch, productId, quantity]);
  const pay = useCallback(() => void dispatch(payOrder()), [dispatch]);
  const finish = useCallback(() => {
    dispatch(checkoutReset());
    // Step 5: back to the product page with the stock updated.
    void dispatch(loadProducts());
  }, [dispatch]);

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
          tokenize={tokenize}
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
        product={product}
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

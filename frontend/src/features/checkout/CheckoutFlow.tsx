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

/** Renders the checkout step the user is on, on top of the product page. */
export function CheckoutFlow() {
  const dispatch = useAppDispatch();
  const checkout = useAppSelector((state) => state.checkout);
  const products = useAppSelector((state) => state.products);
  const product = products.items.find((item) => item.id === checkout.productId);

  const productMissing =
    products.status === 'succeeded' && checkout.productId !== null && !product;

  // A restored checkout may point to a product that no longer exists: start over.
  useEffect(() => {
    if (productMissing) dispatch(checkoutReset());
  }, [dispatch, productMissing]);

  const cancel = useCallback(() => dispatch(checkoutCancelled()), [dispatch]);
  const submit = useCallback(
    (details: PaymentDetailsPayload) => dispatch(paymentDetailsSubmitted(details)),
    [dispatch],
  );

  if (!product) return null;

  if (checkout.step === 'details') {
    return (
      <Modal title="Pago con tarjeta de crédito" onClose={cancel}>
        <PaymentDetailsForm
          product={product}
          initialQuantity={checkout.quantity}
          initialDelivery={checkout.delivery}
          initialCard={checkout.card}
          onSubmit={submit}
          onCancel={cancel}
        />
      </Modal>
    );
  }

  if (checkout.step === 'summary' && checkout.card) {
    // Placeholder until the payment summary (step 3) lands.
    return (
      <Modal title="Resumen de pago" onClose={cancel}>
        <p>
          {checkout.quantity} × {product.name} · {checkout.card.brand} •••• {checkout.card.last4}
        </p>
        <button
          type="button"
          className="button button--ghost"
          onClick={() => dispatch(paymentDetailsEditRequested())}
        >
          Editar datos
        </button>
      </Modal>
    );
  }

  return null;
}

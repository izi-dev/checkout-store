import { lazy, Suspense } from 'react';
import { useAppSelector } from '../../app/hooks';
import './LazyCheckout.css';

const loadCheckout = () => import('./CheckoutFlow');

/** The checkout (forms, validation, payment) is a separate chunk: the catalogue loads faster. */
const CheckoutFlow = lazy(() => loadCheckout().then((module) => ({ default: module.CheckoutFlow })));

/** Starts downloading the checkout chunk when the user shows intent (hover/focus on "Pagar"). */
export const preloadCheckout = (): void => {
  void loadCheckout();
};

function CheckoutLoading() {
  return (
    <div
      className="checkout-loading"
      role="dialog"
      aria-modal="true"
      aria-label="Cargando pago"
      aria-busy="true"
    >
      <div className="checkout-loading__panel">
        <div className="skeleton skeleton--line skeleton--title" />
        <div className="skeleton skeleton--field" />
        <div className="skeleton skeleton--field" />
        <div className="skeleton skeleton--field" />
        <div className="skeleton skeleton--button" />
      </div>
    </div>
  );
}

export function LazyCheckout() {
  const step = useAppSelector((state) => state.checkout.step);
  if (step === 'product') return null;
  return (
    <Suspense fallback={<CheckoutLoading />}>
      <CheckoutFlow />
    </Suspense>
  );
}

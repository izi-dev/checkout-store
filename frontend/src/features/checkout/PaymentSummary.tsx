import { useState } from 'react';
import { formatMoney } from '../../shared/utils/money';
import { Backdrop } from '../../shared/ui/Backdrop';
import type { Product } from '../products/product';
import { CardBrandLogo } from './CardBrandLogo';
import type { CardSummary } from './checkoutSlice';
import type { DeliveryInfo } from './deliveryValidation';
import type { PaymentConfig } from './payment/paymentConfig';
import type { QuoteState } from './quoteSlice';
import type { RequestError } from './transaction/transactionSlice';
import './PaymentSummary.css';

interface PaymentSummaryProps {
  product: Product;
  quantity: number;
  card: CardSummary;
  delivery: DeliveryInfo;
  quote: QuoteState;
  onEdit: () => void;
  onClose: () => void;
  onRetry: () => void;
  onPay: () => void;
  /** Legal documents the customer must accept; null while loading. */
  terms: Pick<PaymentConfig, 'termsUrl' | 'personalDataUrl'> | null;
  paying: boolean;
  payError: RequestError | null;
}

const payErrorMessage = ({ status }: RequestError): string => {
  if (status === 409) return 'Ya no hay suficientes unidades. Ajusta la cantidad.';
  if (status === 400) return 'Revisa tus datos de entrega e intenta de nuevo.';
  return 'No pudimos procesar el pago. Intenta de nuevo: no se te cobrará dos veces.';
};

const quoteErrorMessage = (status: number | null): string => {
  if (status === 409) return 'Ya no hay suficientes unidades. Ajusta la cantidad.';
  if (status === 404) return 'Este producto ya no está disponible.';
  return 'No pudimos calcular el total. Intenta de nuevo.';
};

export function PaymentSummary({
  product,
  quantity,
  card,
  delivery,
  quote,
  onEdit,
  onClose,
  onRetry,
  onPay,
  terms,
  paying,
  payError,
}: PaymentSummaryProps) {
  const [accepted, setAccepted] = useState(false);
  const { data, status, error } = quote;
  const money = (cents: number) => formatMoney(cents, product.currency);

  const back = (
    <div className="summary-context">
      <div className="summary-context__item">
        <CardBrandLogo brand={card.brand} />
        <div>
          <span className="summary-context__label">Pagas con</span>
          <strong>•••• {card.last4}</strong>
          <span className="summary-context__muted">{card.holderName}</span>
        </div>
      </div>
      <div className="summary-context__item">
        <span className="summary-context__icon" aria-hidden="true">
          ⌂
        </span>
        <div>
          <span className="summary-context__label">Enviamos a</span>
          <strong>{delivery.fullName}</strong>
          <span className="summary-context__muted">
            {delivery.address}, {delivery.city}, {delivery.region}
          </span>
        </div>
      </div>
      <button type="button" className="button button--on-dark" onClick={onEdit}>
        Editar datos
      </button>
    </div>
  );

  const front = (
    <div className="summary">
      <h3 className="summary__title">Tu pedido</h3>

      {status === 'failed' && error ? (
        <div className="summary__error" role="alert">
          <p>{quoteErrorMessage(error.status)}</p>
          {error.status === 409 ? (
            <button type="button" className="button button--ghost" onClick={onEdit}>
              Cambiar cantidad
            </button>
          ) : (
            <button type="button" className="button button--ghost" onClick={onRetry}>
              Reintentar
            </button>
          )}
        </div>
      ) : (
        <dl className="summary__lines" aria-busy={status !== 'succeeded'}>
          <div className="summary__line">
            <dt>
              {quantity} × {product.name}
            </dt>
            <dd>{data ? money(data.productAmountInCents) : '—'}</dd>
          </div>
          <div className="summary__line">
            <dt>Tarifa base</dt>
            <dd>{data ? money(data.baseFeeInCents) : '—'}</dd>
          </div>
          <div className="summary__line">
            <dt>Envío</dt>
            <dd>{data ? money(data.deliveryFeeInCents) : '—'}</dd>
          </div>
          <div className="summary__line summary__line--total">
            <dt>Total</dt>
            <dd>{data ? money(data.totalInCents) : 'Calculando…'}</dd>
          </div>
        </dl>
      )}

      <label className="summary__terms">
        <input
          type="checkbox"
          checked={accepted}
          disabled={!terms}
          onChange={(event) => setAccepted(event.target.checked)}
        />
        <span>
          Acepto el{' '}
          <a href={terms?.termsUrl} target="_blank" rel="noopener noreferrer">
            reglamento de usuarios
          </a>{' '}
          y autorizo el{' '}
          <a href={terms?.personalDataUrl} target="_blank" rel="noopener noreferrer">
            tratamiento de mis datos personales
          </a>
          .
        </span>
      </label>

      {payError && (
        <p className="summary__pay-error" role="alert">
          {payErrorMessage(payError)}
        </p>
      )}

      <button
        type="button"
        className="button summary__pay"
        disabled={!data || !accepted || !terms || paying}
        onClick={onPay}
      >
        {paying ? 'Procesando pago…' : data ? `Pagar ${money(data.totalInCents)}` : 'Pagar'}
      </button>
    </div>
  );

  return <Backdrop title="Resumen de pago" onClose={paying ? undefined : onClose} back={back} front={front} />;
}

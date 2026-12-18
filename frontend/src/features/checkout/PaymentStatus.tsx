import { formatMoney } from '../../shared/utils/money';
import { Backdrop } from '../../shared/ui/Backdrop';
import type { DeliveryInfo } from './deliveryValidation';
import type { TransactionView } from './transaction/transaction';
import './PaymentStatus.css';

interface PaymentStatusProps {
  delivery: DeliveryInfo;
  transaction: TransactionView | null;
  exhausted: boolean;
  onCheckAgain: () => void;
  onFinish: () => void;
}

const HEADLINES = {
  PENDING: { icon: '…', title: 'Procesando tu pago', tone: 'pending' },
  APPROVED: { icon: '✓', title: '¡Pago aprobado!', tone: 'success' },
  DECLINED: { icon: '✕', title: 'Pago rechazado', tone: 'error' },
  VOIDED: { icon: '✕', title: 'Pago anulado', tone: 'error' },
  ERROR: { icon: '!', title: 'No pudimos procesar tu pago', tone: 'error' },
} as const;

/** Step 4: final status of the transaction, then back to the product page (step 5). */
export function PaymentStatus({
  delivery,
  transaction,
  exhausted,
  onCheckAgain,
  onFinish,
}: PaymentStatusProps) {
  const status = transaction?.status ?? 'PENDING';
  const headline = HEADLINES[status];
  const pending = status === 'PENDING';
  const money = (cents: number) => formatMoney(cents, transaction?.currency ?? 'COP');

  const back = (
    <div className={`payment-status payment-status--${headline.tone}`} role="status" aria-live="polite">
      <span className="payment-status__icon" aria-hidden="true">
        {headline.icon}
      </span>
      <p className="payment-status__title">{headline.title}</p>
      {pending && !exhausted && <p className="payment-status__hint">Esto puede tardar unos segundos…</p>}
      {pending && exhausted && <p className="payment-status__hint">Tu pago sigue en proceso con el banco.</p>}
      {!pending && transaction?.statusMessage && (
        <p className="payment-status__hint">{transaction.statusMessage}</p>
      )}
    </div>
  );

  const front = (
    <div className="summary">
      <h3 className="summary__title">Detalle de la transacción</h3>
      {transaction ? (
        <dl className="summary__lines">
          <div className="summary__line">
            <dt>Número de transacción</dt>
            <dd className="payment-status__reference">{transaction.reference}</dd>
          </div>
          {transaction.items.map((item) => (
            <div key={item.productId} className="summary__line">
              <dt>
                <span className="summary__qty">{item.quantity} ×</span> {item.productName}
              </dt>
              <dd>{money(item.amountInCents)}</dd>
            </div>
          ))}
          <div className="summary__line summary__line--total">
            <dt>Total</dt>
            <dd>{money(transaction.totalInCents)}</dd>
          </div>
        </dl>
      ) : (
        <p aria-busy="true">Consultando la transacción…</p>
      )}

      {status === 'APPROVED' && (
        <p className="payment-status__delivery">
          Enviaremos tu pedido a {delivery.fullName}, {delivery.address}, {delivery.city}.
        </p>
      )}

      {pending && exhausted && (
        <button type="button" className="button button--ghost" onClick={onCheckAgain}>
          Consultar de nuevo
        </button>
      )}
      {(!pending || exhausted) && (
        <button type="button" className="button summary__pay" onClick={onFinish}>
          {status === 'APPROVED' ? 'Seguir comprando' : 'Volver a la tienda'}
        </button>
      )}
    </div>
  );

  return (
    <Backdrop title="Estado del pago" onClose={pending ? undefined : onFinish} back={back} front={front} />
  );
}

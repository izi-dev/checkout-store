import { useCallback, useId, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { ArrowRightIcon, BagIcon, CloseIcon, LockIcon } from '../../shared/ui/icons';
import { imageUrl } from '../../shared/ui/ProductImage';
import { useDialog } from '../../shared/ui/useDialog';
import { formatMoney } from '../../shared/utils/money';
import { checkoutStarted } from '../checkout/checkoutSlice';
import { preloadCheckout } from '../checkout/LazyCheckout';
import {
  cartClosed,
  itemRemoved,
  maxQuantity,
  quantityChanged,
  selectCartCount,
  selectCartLines,
  selectCartSubtotal,
} from './cartSlice';
import { QuantityStepper } from './QuantityStepper';
import './Cart.css';

/** Side panel with the cart: change quantities, remove products and go to checkout. */
export function CartDrawer() {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector((state) => state.cart.isOpen);
  // Stable: useDialog moves focus into the panel only when it opens.
  const close = useCallback(() => dispatch(cartClosed()), [dispatch]);
  if (!isOpen) return null;
  return <CartPanel onClose={close} />;
}

function CartPanel({ onClose: close }: { onClose: () => void }) {
  const dispatch = useAppDispatch();
  const lines = useAppSelector(selectCartLines);
  const count = useAppSelector(selectCartCount);
  const subtotal = useAppSelector(selectCartSubtotal);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useDialog(panelRef, close);

  const currency = lines[0]?.currency ?? 'COP';

  return (
    <div
      className="drawer-backdrop"
      data-testid="cart-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <aside ref={panelRef} className="drawer" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="drawer__header">
          <h2 id={titleId} className="drawer__title">
            Tu carrito {count > 0 && <span className="drawer__count">({count})</span>}
          </h2>
          <button type="button" className="icon-button" aria-label="Cerrar carrito" onClick={close}>
            <CloseIcon />
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="drawer__empty">
            <span className="drawer__empty-icon">
              <BagIcon size={28} />
            </span>
            <p className="drawer__empty-title">Tu carrito está vacío</p>
            <p>Agrega productos del catálogo y aparecerán aquí.</p>
            <a className="button" href="#catalogo" onClick={close}>
              Explorar productos
            </a>
          </div>
        ) : (
          <>
            <ul className="drawer__lines" aria-label="Productos en el carrito">
              {lines.map((line) => (
                <li key={line.productId} className="cart-line">
                  <img
                    className="cart-line__image"
                    src={imageUrl(line.imageUrl, 160)}
                    alt=""
                    width={80}
                    height={80}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="cart-line__info">
                    <p className="cart-line__brand">{line.brand}</p>
                    <p className="cart-line__name">{line.name}</p>
                    <p className="cart-line__unit">{formatMoney(line.priceInCents, line.currency)} c/u</p>
                    <div className="cart-line__actions">
                      <QuantityStepper
                        value={line.quantity}
                        max={maxQuantity(line)}
                        label={line.name}
                        onChange={(quantity) =>
                          dispatch(quantityChanged({ productId: line.productId, quantity }))
                        }
                      />
                      <button
                        type="button"
                        className="link-button"
                        aria-label={`Eliminar ${line.name} del carrito`}
                        onClick={() => dispatch(itemRemoved(line.productId))}
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                  <p className="cart-line__amount">
                    {formatMoney(line.priceInCents * line.quantity, line.currency)}
                  </p>
                </li>
              ))}
            </ul>

            <footer className="drawer__footer">
              <dl className="drawer__totals">
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatMoney(subtotal, currency)}</dd>
                </div>
              </dl>
              <p className="drawer__note">Envío y tarifa base se calculan en el siguiente paso.</p>
              <button
                type="button"
                className="button button--block button--lg"
                onPointerEnter={preloadCheckout}
                onFocus={preloadCheckout}
                onClick={() => dispatch(checkoutStarted())}
              >
                <LockIcon size={18} />
                Ir a pagar
                <ArrowRightIcon size={18} />
              </button>
              <button type="button" className="button button--ghost button--block" onClick={close}>
                Seguir comprando
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}

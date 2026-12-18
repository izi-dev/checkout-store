import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { CheckIcon, CloseIcon } from '../../shared/ui/icons';
import { imageUrl } from '../../shared/ui/ProductImage';
import { cartOpened, toastDismissed } from './cartSlice';

export const TOAST_MS = 4000;

/** "Added to cart" confirmation with a shortcut to the cart. Hidden while the cart is open. */
export function AddedToast() {
  const dispatch = useAppDispatch();
  const lastAdded = useAppSelector((state) => state.cart.lastAdded);
  const isOpen = useAppSelector((state) => state.cart.isOpen);
  const line = useAppSelector((state) =>
    state.cart.lines.find((item) => item.productId === state.cart.lastAdded?.productId),
  );

  useEffect(() => {
    if (!lastAdded) return;
    const timer = setTimeout(() => dispatch(toastDismissed()), TOAST_MS);
    return () => clearTimeout(timer);
  }, [dispatch, lastAdded]);

  if (!lastAdded || !line || isOpen) return null;

  return (
    <div key={lastAdded.at} className="toast" role="status">
      <img className="toast__image" src={imageUrl(line.imageUrl, 96)} alt="" width={48} height={48} />
      <div className="toast__text">
        <p className="toast__title">
          <CheckIcon size={16} /> Agregado al carrito
        </p>
        <p className="toast__name">{line.name}</p>
      </div>
      <button
        type="button"
        className="button button--sm"
        onClick={() => {
          dispatch(toastDismissed());
          dispatch(cartOpened());
        }}
      >
        Ver carrito
      </button>
      <button
        type="button"
        className="icon-button icon-button--sm"
        aria-label="Cerrar aviso"
        onClick={() => dispatch(toastDismissed())}
      >
        <CloseIcon size={16} />
      </button>
    </div>
  );
}

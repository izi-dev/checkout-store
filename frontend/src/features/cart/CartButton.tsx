import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { BagIcon } from '../../shared/ui/icons';
import { preloadCheckout } from '../checkout/LazyCheckout';
import { cartOpened, selectCartCount } from './cartSlice';
import './Cart.css';

/** Header bag with the number of units; the badge bumps every time something is added. */
export function CartButton() {
  const dispatch = useAppDispatch();
  const count = useAppSelector(selectCartCount);
  const bump = useAppSelector((state) => state.cart.lastAdded?.at);

  return (
    <button
      type="button"
      className="cart-button"
      aria-label={
        count === 0 ? 'Carrito vacío' : `Carrito: ${count} ${count === 1 ? 'producto' : 'productos'}`
      }
      aria-haspopup="dialog"
      onClick={() => dispatch(cartOpened())}
      // Opening the cart is the step before paying: warm up the checkout code.
      onPointerEnter={count > 0 ? preloadCheckout : undefined}
    >
      <BagIcon size={22} />
      {count > 0 && (
        <span key={bump} className="cart-button__badge" aria-hidden="true">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  );
}

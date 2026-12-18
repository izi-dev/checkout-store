import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { aCartLine, aProduct } from '../../../test/fixtures';
import { renderWithStore } from '../../../test/renderWithStore';
import { AddedToast, TOAST_MS } from './AddedToast';
import { CartButton } from './CartButton';
import { CartDrawer } from './CartDrawer';
import { cartOpened, initialCartState, itemAdded, type CartLine } from './cartSlice';

const renderCart = (lines: CartLine[] = []) =>
  renderWithStore(
    <>
      <CartButton />
      <CartDrawer />
      <AddedToast />
    </>,
    { cart: { ...initialCartState, lines } },
  );

describe('Cart', () => {
  afterEach(() => jest.useRealTimers());

  it('shows an empty bag and an empty cart with a way back to the catalogue', async () => {
    renderCart();
    await userEvent.click(screen.getByRole('button', { name: 'Carrito vacío' }));
    const drawer = screen.getByRole('dialog', { name: 'Tu carrito' });
    expect(drawer).toHaveTextContent('Tu carrito está vacío');
    await userEvent.click(within(drawer).getByRole('link', { name: 'Explorar productos' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lists the lines with amounts, changes quantities, removes products and shows the subtotal', async () => {
    const user = userEvent.setup();
    const { store } = renderCart([
      aCartLine({ stock: 2 }),
      aCartLine({ productId: 'p-2', name: 'Reloj Nova', priceInCents: 100_000 }),
    ]);
    await user.click(screen.getByRole('button', { name: 'Carrito: 2 productos' }));
    const drawer = screen.getByRole('dialog', { name: /Tu carrito/ });
    expect(drawer).toHaveTextContent('(2)');
    expect(drawer).toHaveTextContent(/Subtotal\s*\$\s?190\.900/);

    const pulse = within(drawer).getByRole('group', { name: 'Cantidad de Audífonos Pulse' });
    expect(within(pulse).getByRole('button', { name: 'Disminuir cantidad' })).toBeDisabled();
    await user.click(within(pulse).getByRole('button', { name: 'Aumentar cantidad' }));
    expect(within(pulse).getByRole('status')).toHaveTextContent('2');
    expect(within(pulse).getByRole('button', { name: 'Aumentar cantidad' })).toBeDisabled();
    await user.click(within(pulse).getByRole('button', { name: 'Disminuir cantidad' }));
    expect(store.getState().cart.lines[0].quantity).toBe(1);

    await user.click(within(drawer).getByRole('button', { name: 'Eliminar Reloj Nova del carrito' }));
    expect(store.getState().cart.lines.map((line) => line.productId)).toEqual(['p-1']);
    expect(screen.getByRole('button', { name: 'Carrito: 1 producto' })).toBeInTheDocument();
  });

  it('goes to checkout from the cart', async () => {
    const { store } = renderCart([aCartLine()]);
    act(() => {
      store.dispatch(cartOpened());
    });
    await userEvent.click(screen.getByRole('button', { name: /Ir a pagar/ }));
    expect(store.getState().checkout.step).toBe('details');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes with the close button, "Seguir comprando", Escape and a click outside', async () => {
    const user = userEvent.setup();
    const { store } = renderCart([aCartLine()]);
    const open = () => act(() => void store.dispatch(cartOpened()));

    open();
    await user.click(screen.getByRole('button', { name: 'Cerrar carrito' }));
    open();
    await user.click(screen.getByRole('button', { name: 'Seguir comprando' }));
    open();
    await user.keyboard('{Escape}');
    open();
    await user.click(screen.getByTestId('cart-backdrop'));
    expect(store.getState().cart.isOpen).toBe(false);
  });

  it('confirms an added product with a toast that opens the cart, and hides it after a while', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const { store } = renderCart();
    act(() => {
      store.dispatch(itemAdded(aProduct()));
    });
    expect(screen.getByRole('status')).toHaveTextContent('Agregado al carrito');
    expect(screen.getByText('1', { selector: '.cart-button__badge' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver carrito' }));
    expect(screen.getByRole('dialog', { name: /Tu carrito/ })).toBeInTheDocument();
    expect(screen.queryByText('Agregado al carrito')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cerrar carrito' }));
    act(() => {
      store.dispatch(itemAdded(aProduct()));
    });
    await user.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
    expect(screen.queryByText('Agregado al carrito')).not.toBeInTheDocument();

    act(() => {
      store.dispatch(itemAdded(aProduct()));
    });
    act(() => {
      jest.advanceTimersByTime(TOAST_MS);
    });
    expect(screen.queryByText('Agregado al carrito')).not.toBeInTheDocument();
  });

  it('caps the badge at 99+', () => {
    renderCart([aCartLine({ quantity: 100, stock: 100 })]);
    expect(screen.getByText('99+')).toBeInTheDocument();
  });
});

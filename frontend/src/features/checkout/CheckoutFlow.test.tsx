import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { aCardSummary, aDelivery, aProduct } from '../../../test/fixtures';
import { renderWithStore } from '../../../test/renderWithStore';
import { CheckoutFlow } from './CheckoutFlow';
import { initialCheckoutState, type CheckoutState } from './checkoutSlice';

const loadedProducts = { items: [aProduct()], status: 'succeeded' as const, error: null };

const renderFlow = (checkout: Partial<CheckoutState>, products = loadedProducts) =>
  renderWithStore(<CheckoutFlow />, {
    products,
    checkout: { ...initialCheckoutState, ...checkout },
  });

describe('CheckoutFlow', () => {
  it('renders nothing on the product step', () => {
    renderFlow({});
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the payment form on the details step and cancels back to the product', async () => {
    const { store } = renderFlow({ step: 'details', productId: 'p-1' });
    expect(screen.getByRole('dialog', { name: 'Pago con tarjeta de crédito' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(store.getState().checkout.step).toBe('product');
  });

  it('moves to the summary when the form is submitted', async () => {
    const user = userEvent.setup();
    const { store } = renderFlow({
      step: 'details',
      productId: 'p-1',
      delivery: aDelivery(),
      card: aCardSummary(),
    });
    await user.type(screen.getByLabelText('Número de tarjeta'), '4242424242424242');
    await user.type(screen.getByLabelText('Vence (MM/AA)'), '1230');
    await user.type(screen.getByLabelText('CVC'), '123');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(store.getState().checkout).toMatchObject({ step: 'summary', card: aCardSummary() });
    expect(screen.getByRole('dialog', { name: 'Resumen de pago' })).toHaveTextContent('VISA •••• 4242');
  });

  it('lets the user edit the details from the summary', async () => {
    const { store } = renderFlow({ step: 'summary', productId: 'p-1', card: aCardSummary() });
    await userEvent.click(screen.getByRole('button', { name: 'Editar datos' }));
    expect(store.getState().checkout.step).toBe('details');
  });

  it('renders nothing on the summary step without card data', () => {
    renderFlow({ step: 'summary', productId: 'p-1', card: null });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('waits for products before rendering a restored checkout', () => {
    const { store } = renderFlow(
      { step: 'details', productId: 'p-1' },
      { items: [], status: 'loading' as never, error: null },
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(store.getState().checkout.step).toBe('details');
  });

  it('resets a restored checkout whose product no longer exists', () => {
    const { store } = renderFlow({ step: 'details', productId: 'gone' });
    expect(store.getState().checkout).toEqual(initialCheckoutState);
  });
});

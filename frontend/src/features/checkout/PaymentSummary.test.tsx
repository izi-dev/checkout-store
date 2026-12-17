import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { aCardSummary, aDelivery, aProduct, aQuote } from '../../../test/fixtures';
import { PaymentSummary } from './PaymentSummary';
import { initialQuoteState, type QuoteState } from './quoteSlice';

const loaded: QuoteState = { data: aQuote(), status: 'succeeded', error: null, key: 'p-1:1' };

const setup = (props: Partial<React.ComponentProps<typeof PaymentSummary>> = {}) => {
  const handlers = { onEdit: jest.fn(), onClose: jest.fn(), onRetry: jest.fn(), onPay: jest.fn() };
  render(
    <PaymentSummary
      product={aProduct()}
      quantity={1}
      card={aCardSummary({ brand: 'MASTERCARD', last4: '4444' })}
      delivery={aDelivery()}
      quote={loaded}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
};

const amountOf = (label: string) =>
  within(screen.getByText(label).closest('div')!).getByRole('definition');

describe('PaymentSummary', () => {
  it('shows payment and delivery context on the back layer', () => {
    setup();
    expect(screen.getByRole('img', { name: 'MasterCard' })).toBeInTheDocument();
    expect(screen.getByText('•••• 4444')).toBeInTheDocument();
    expect(screen.getByText('Calle 10 # 20-30, Medellín, Antioquia')).toBeInTheDocument();
  });

  it('shows the API breakdown: product, base fee, delivery fee and total', () => {
    setup();
    expect(amountOf('1 × Audífonos Pulse')).toHaveTextContent('189.900');
    expect(amountOf('Tarifa base')).toHaveTextContent('3.000');
    expect(amountOf('Envío')).toHaveTextContent('10.000');
    expect(amountOf('Total')).toHaveTextContent('202.900');
  });

  it('pays the quoted total', async () => {
    const { onPay } = setup();
    await userEvent.click(screen.getByRole('button', { name: /Pagar \$\s?202\.900/ }));
    expect(onPay).toHaveBeenCalled();
  });

  it('disables paying while the quote loads or when payment is not available', () => {
    setup({ quote: { ...initialQuoteState, status: 'loading' } });
    expect(screen.getByText('Calculando…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pagar' })).toBeDisabled();
  });

  it('disables paying without a pay handler', () => {
    setup({ onPay: undefined });
    expect(screen.getByRole('button', { name: /Pagar/ })).toBeDisabled();
  });

  it('asks to change the quantity on a stock conflict', async () => {
    const { onEdit } = setup({
      quote: { ...initialQuoteState, status: 'failed', error: { status: 409, message: 'x' } },
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Ya no hay suficientes unidades');
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar cantidad' }));
    expect(onEdit).toHaveBeenCalled();
  });

  it.each([
    [404, 'Este producto ya no está disponible.'],
    [null, 'No pudimos calcular el total. Intenta de nuevo.'],
  ])('offers a retry on error %p', async (status, message) => {
    const { onRetry } = setup({
      quote: { ...initialQuoteState, status: 'failed', error: { status, message: 'x' } },
    });
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('goes back to edit details and closes', async () => {
    const { onEdit, onClose } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Editar datos' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onEdit).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});

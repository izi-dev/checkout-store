import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { aCardSummary, aDelivery, aPaymentConfig, aQuote } from '../../../test/fixtures';
import { PaymentSummary } from './PaymentSummary';
import { initialQuoteState, type QuoteState } from './quoteSlice';

const loaded: QuoteState = { data: aQuote(), status: 'succeeded', error: null, key: 'p-1:1' };

const setup = (props: Partial<React.ComponentProps<typeof PaymentSummary>> = {}) => {
  const handlers = {
    onEdit: jest.fn(),
    onReviewCart: jest.fn(),
    onClose: jest.fn(),
    onRetry: jest.fn(),
    onPay: jest.fn(),
  };
  render(
    <PaymentSummary
      card={aCardSummary({ brand: 'MASTERCARD', last4: '4444' })}
      delivery={aDelivery()}
      quote={loaded}
      terms={aPaymentConfig()}
      paying={false}
      payError={null}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
};

const amountOf = (label: string | RegExp) =>
  within(screen.getByText(label).closest('div')!).getByRole('definition');

describe('PaymentSummary', () => {
  it('shows payment and delivery context on the back layer', () => {
    setup();
    expect(screen.getByRole('img', { name: 'MasterCard' })).toBeInTheDocument();
    expect(screen.getByText('•••• 4444')).toBeInTheDocument();
    expect(screen.getByText('Calle 10 # 20-30, Medellín, Antioquia')).toBeInTheDocument();
  });

  it('shows the API breakdown: every line, subtotal, base fee, delivery fee and total', () => {
    setup({
      quote: {
        ...loaded,
        data: aQuote({
          lines: [
            ...aQuote().lines,
            {
              productId: 'p-2',
              productName: 'Reloj Nova',
              quantity: 2,
              unitPriceInCents: 50_000,
              amountInCents: 100_000,
            },
          ],
          productAmountInCents: 19_090_000,
        }),
      },
    });
    expect(amountOf(/Audífonos Pulse/)).toHaveTextContent('189.900');
    expect(screen.getByText(/Reloj Nova/)).toHaveTextContent('2 × Reloj Nova');
    expect(amountOf(/Reloj Nova/)).toHaveTextContent('1.000');
    expect(amountOf('Subtotal')).toHaveTextContent('190.900');
    expect(amountOf('Tarifa base')).toHaveTextContent('3.000');
    expect(amountOf('Envío')).toHaveTextContent('10.000');
    expect(amountOf('Total')).toHaveTextContent('202.900');
  });

  it('pays the quoted total once the terms are accepted', async () => {
    const { onPay } = setup();
    const pay = screen.getByRole('button', { name: /Pagar \$\s?202\.900/ });
    expect(pay).toBeDisabled();
    expect(screen.getByRole('link', { name: 'reglamento de usuarios' })).toHaveAttribute(
      'href',
      'https://gateway.test/terms.pdf',
    );
    expect(screen.getByRole('link', { name: /tratamiento de mis datos/ })).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    );
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(pay);
    expect(onPay).toHaveBeenCalled();
  });

  it('cannot be closed or paid twice while the payment is processing', () => {
    setup({ paying: true });
    expect(screen.getByRole('button', { name: 'Procesando pago…' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Cerrar' })).not.toBeInTheDocument();
  });

  it.each([
    [409, 'Ajusta tu carrito'],
    [400, 'Revisa tus datos de entrega'],
    [null, 'no se te cobrará dos veces'],
  ])('explains a %s payment error', (status, text) => {
    setup({ payError: { status, message: 'x' } });
    expect(screen.getByRole('alert')).toHaveTextContent(text);
  });

  it('disables paying while the quote loads or when payment is not available', () => {
    setup({ quote: { ...initialQuoteState, status: 'loading' } });
    expect(screen.getByText('Calculando…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pagar' })).toBeDisabled();
  });

  it('disables the terms until the payment config loads', () => {
    setup({ terms: null });
    expect(screen.getByRole('checkbox')).toBeDisabled();
    expect(screen.getByRole('button', { name: /Pagar/ })).toBeDisabled();
  });

  it.each([
    [409, 'Ya no hay suficientes unidades de un producto'],
    [404, 'Un producto de tu carrito ya no está disponible.'],
  ])('sends the customer back to the cart on a %s quote error', async (status, message) => {
    const { onReviewCart } = setup({
      quote: { ...initialQuoteState, status: 'failed', error: { status, message: 'x' } },
    });
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    await userEvent.click(screen.getByRole('button', { name: 'Revisar carrito' }));
    expect(onReviewCart).toHaveBeenCalled();
  });

  it.each([[500, 'No pudimos calcular el total. Intenta de nuevo.']])(
    'offers a retry on error %p',
    async (status, message) => {
      const { onRetry } = setup({
        quote: { ...initialQuoteState, status: 'failed', error: { status, message: 'x' } },
      });
      expect(screen.getByRole('alert')).toHaveTextContent(message);
      await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
      expect(onRetry).toHaveBeenCalled();
    },
  );

  it('goes back to edit details and closes', async () => {
    const { onEdit, onClose } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Editar datos' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onEdit).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});

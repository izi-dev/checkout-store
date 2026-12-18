import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { aCardSummary, aCartLine, aDelivery } from '../../../test/fixtures';
import { TokenizationError } from './payment/cardTokenizer';
import { PaymentDetailsForm } from './PaymentDetailsForm';

// Typing a whole form with user-event is slow under a full parallel run.
jest.setTimeout(20_000);

const NOW = new Date(2026, 11, 17);

const setup = (props: Partial<React.ComponentProps<typeof PaymentDetailsForm>> = {}) => {
  const onSubmit = jest.fn();
  const onCancel = jest.fn();
  const tokenize = jest.fn().mockResolvedValue({ token: 'tok_test_4242', brand: 'VISA', last4: '4242' });
  render(
    <PaymentDetailsForm
      lines={[aCartLine({ quantity: 2 })]}
      initialDelivery={null}
      initialCard={null}
      onSubmit={onSubmit}
      onCancel={onCancel}
      tokenize={tokenize}
      now={NOW}
      {...props}
    />,
  );
  return { onSubmit, onCancel, tokenize, user: userEvent.setup() };
};

const fillCard = async (user: ReturnType<typeof userEvent.setup>, number = '4242424242424242') => {
  await user.type(screen.getByLabelText('Número de tarjeta'), number);
  await user.type(screen.getByLabelText('Nombre en la tarjeta'), 'Ana Pérez');
  await user.type(screen.getByLabelText('Vence (MM/AA)'), '1228');
  await user.type(screen.getByLabelText('CVC'), '123');
};

const fillDelivery = async (user: ReturnType<typeof userEvent.setup>) => {
  const d = aDelivery();
  await user.type(screen.getByLabelText('Nombre completo'), d.fullName);
  await user.type(screen.getByLabelText('Correo'), d.email);
  await user.type(screen.getByLabelText('Celular'), '300 123 4567');
  await user.type(screen.getByLabelText('Dirección'), d.address);
  await user.type(screen.getByLabelText('Ciudad'), d.city);
  await user.type(screen.getByLabelText('Departamento'), d.region);
};

describe('PaymentDetailsForm', () => {
  it('formats the card number and detects VISA and MasterCard', async () => {
    const { user } = setup();
    const number = screen.getByLabelText('Número de tarjeta');

    await user.type(number, '4242424242424242');
    expect(number).toHaveValue('4242 4242 4242 4242');
    expect(screen.getByRole('img', { name: 'VISA' })).toBeInTheDocument();

    await user.clear(number);
    await user.type(number, '5555');
    expect(screen.getByRole('img', { name: 'MasterCard' })).toBeInTheDocument();
  });

  it('formats expiry and keeps CVC numeric', async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText('Vence (MM/AA)'), '1228');
    expect(screen.getByLabelText('Vence (MM/AA)')).toHaveValue('12/28');
    await user.type(screen.getByLabelText('CVC'), '1a2b3');
    expect(screen.getByLabelText('CVC')).toHaveValue('123');
  });

  it('shows a field error after leaving it', async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText('Número de tarjeta'), '4242');
    expect(screen.queryByText('El número debe tener 16 dígitos')).not.toBeInTheDocument();
    await user.tab();
    expect(screen.getByText('El número debe tener 16 dígitos')).toBeInTheDocument();
    expect(screen.getByLabelText('Número de tarjeta')).toHaveAttribute('aria-invalid', 'true');
  });

  it('blocks submit with errors and focuses the first invalid field', async () => {
    const { user, onSubmit } = setup();
    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Escribe tu nombre completo')).toBeInTheDocument();
    expect(screen.getByLabelText('Número de tarjeta')).toHaveFocus();
  });

  it('tokenizes the card and submits normalized delivery and only a card summary', async () => {
    const { user, onSubmit, tokenize } = setup();
    await fillCard(user);
    await fillDelivery(user);
    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }));

    expect(onSubmit).toHaveBeenCalledWith({ delivery: aDelivery(), card: aCardSummary() });
    expect(JSON.stringify(onSubmit.mock.calls[0][0])).not.toContain('4242424242424242');
    expect(tokenize).toHaveBeenCalledWith(
      { number: '4242 4242 4242 4242', holderName: 'Ana Pérez', expiry: '12/28', cvc: '123' },
      'VISA',
    );
  });

  it('shows the tokenization error and lets the user retry', async () => {
    const { user, onSubmit, tokenize } = setup();
    tokenize.mockRejectedValueOnce(new TokenizationError('La pasarela rechazó la tarjeta.'));
    await fillCard(user);
    await fillDelivery(user);
    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('La pasarela rechazó la tarjeta.');
    expect(onSubmit).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('falls back to a generic message for unexpected tokenization failures', async () => {
    const { user, tokenize } = setup();
    tokenize.mockRejectedValueOnce('boom');
    await fillCard(user);
    await fillDelivery(user);
    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos validar la tarjeta');
  });

  it('reuses the saved card token without asking for the card again', async () => {
    const { user, onSubmit, tokenize } = setup({ initialDelivery: aDelivery(), initialCard: aCardSummary() });
    expect(screen.getByText('•••• 4242')).toBeInTheDocument();
    expect(screen.queryByLabelText('Número de tarjeta')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }));
    expect(tokenize).not.toHaveBeenCalled();
    expect(onSubmit).toHaveBeenCalledWith({ delivery: aDelivery(), card: aCardSummary() });
  });

  it('reminds what is being bought: units, subtotal and thumbnails', () => {
    setup({
      lines: [
        aCartLine({ quantity: 2 }),
        ...['p-2', 'p-3', 'p-4', 'p-5', 'p-6'].map((productId) => aCartLine({ productId, name: productId })),
      ],
    });
    const preview = screen.getByRole('region', { name: 'Tu pedido' });
    expect(preview).toHaveTextContent('7 productos');
    expect(preview).toHaveTextContent(/Subtotal \$\s?1\.329\.300/);
    expect(screen.getAllByRole('img', { name: /p-|Audífonos/ })).toHaveLength(4);
    expect(preview).toHaveTextContent('+2');
  });

  it('says "1 producto" for a single unit', () => {
    setup({ lines: [aCartLine()] });
    expect(screen.getByRole('region', { name: 'Tu pedido' })).toHaveTextContent('1 producto');
  });

  it('prefills saved delivery and holder name and cancels', async () => {
    const { user, onCancel } = setup({ initialDelivery: aDelivery(), initialCard: aCardSummary() });
    await user.click(screen.getByRole('button', { name: 'Usar otra tarjeta' }));
    expect(screen.getByLabelText('Nombre completo')).toHaveValue('Ana Pérez');
    expect(screen.getByLabelText('Nombre en la tarjeta')).toHaveValue('Ana Pérez');
    expect(screen.getByLabelText('Número de tarjeta')).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('rejects unsupported card brands', async () => {
    const { user, onSubmit } = setup();
    await fillCard(user, '6011111111111117');
    await fillDelivery(user);
    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }));
    expect(screen.getByText('Solo aceptamos tarjetas VISA y MasterCard')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

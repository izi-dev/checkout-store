import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { aCardSummary, aDelivery, aProduct } from '../../../test/fixtures';
import { PaymentDetailsForm } from './PaymentDetailsForm';

const NOW = new Date(2026, 11, 17);

const setup = (props: Partial<React.ComponentProps<typeof PaymentDetailsForm>> = {}) => {
  const onSubmit = jest.fn();
  const onCancel = jest.fn();
  render(
    <PaymentDetailsForm
      product={aProduct({ stock: 3 })}
      initialQuantity={1}
      initialDelivery={null}
      initialCard={null}
      onSubmit={onSubmit}
      onCancel={onCancel}
      now={NOW}
      {...props}
    />,
  );
  return { onSubmit, onCancel, user: userEvent.setup() };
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
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Escribe tu nombre completo')).toBeInTheDocument();
    expect(screen.getByLabelText('Número de tarjeta')).toHaveFocus();
  });

  it('submits quantity, normalized delivery and only a card summary', async () => {
    const { user, onSubmit } = setup();
    await user.click(screen.getByRole('button', { name: 'Aumentar cantidad' }));
    await fillCard(user);
    await fillDelivery(user);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(onSubmit).toHaveBeenCalledWith({
      quantity: 2,
      delivery: aDelivery(),
      card: aCardSummary(),
    });
    expect(JSON.stringify(onSubmit.mock.calls[0][0])).not.toContain('4242424242424242');
  });

  it('limits quantity between 1 and the available stock', async () => {
    const { user } = setup();
    const minus = screen.getByRole('button', { name: 'Disminuir cantidad' });
    const plus = screen.getByRole('button', { name: 'Aumentar cantidad' });
    expect(minus).toBeDisabled();
    await user.click(plus);
    await user.click(plus);
    expect(screen.getByRole('status')).toHaveTextContent('3');
    expect(plus).toBeDisabled();
    await user.click(minus);
    expect(screen.getByRole('status')).toHaveTextContent('2');
  });

  it('prefills saved delivery and holder name, caps quantity at stock and cancels', async () => {
    const { user, onCancel } = setup({
      initialQuantity: 9,
      initialDelivery: aDelivery(),
      initialCard: aCardSummary(),
    });
    expect(screen.getByLabelText('Nombre completo')).toHaveValue('Ana Pérez');
    expect(screen.getByLabelText('Nombre en la tarjeta')).toHaveValue('Ana Pérez');
    expect(screen.getByLabelText('Número de tarjeta')).toHaveValue('');
    expect(screen.getByRole('status')).toHaveTextContent('3');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('rejects unsupported card brands', async () => {
    const { user, onSubmit } = setup();
    await fillCard(user, '6011111111111117');
    await fillDelivery(user);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Solo aceptamos tarjetas VISA y MasterCard')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  aCardSummary,
  aCartLine,
  aDelivery,
  aPaymentConfig,
  aQuote,
  aTransaction,
  jsonResponse,
} from '../../../test/fixtures';
import { createTestQueryClient, renderWithStore as renderWithProviders } from '../../../test/renderWithStore';
import type { RootState } from '../../app/store';
import { HttpError } from '../../shared/http/httpClient';
import { initialCartState, type CartLine } from '../cart/cartSlice';
import { CheckoutFlow } from './CheckoutFlow';
import { initialCheckoutState, type CheckoutState } from './checkoutSlice';
import { paymentConfigApi } from './payment/paymentConfig';
import { quoteApi } from './quoteApi';
import { transactionApi } from './transaction/transactionApi';
import { MAX_POLLS, POLL_INTERVAL_MS } from './transaction/useTransactionPolling';

/** One product in the cart, as when the customer clicks "Ir a pagar". */
const renderWithStore = (
  ui: React.ReactElement,
  state: Partial<RootState> = {},
  lines: CartLine[] = [aCartLine()],
) => renderWithProviders(ui, { cart: { ...initialCartState, lines }, ...state }, createTestQueryClient());
const loadedConfig = { data: aPaymentConfig(), status: 'succeeded' as const };

const renderFlow = (checkout: Partial<CheckoutState>) =>
  renderWithStore(<CheckoutFlow />, {
    checkout: { ...initialCheckoutState, ...checkout },
    paymentConfig: loadedConfig,
  });

const mockFetch = (response: Response) => {
  const fetchMock = jest.fn().mockResolvedValue(response);
  global.fetch = fetchMock;
  return fetchMock;
};

const atSummary = { step: 'summary' as const, card: aCardSummary(), delivery: aDelivery() };

describe('CheckoutFlow', () => {
  beforeEach(() => {
    jest.spyOn(quoteApi, 'get').mockResolvedValue(aQuote());
    jest.spyOn(paymentConfigApi, 'get').mockResolvedValue(aPaymentConfig());
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('renders nothing on the product step', () => {
    renderFlow({});
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the payment form on the details step and cancels back to the product', async () => {
    const { store } = renderFlow({ step: 'details' });
    expect(screen.getByRole('dialog', { name: 'Envío y pago' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(store.getState().checkout.step).toBe('product');
  });

  it('loads the payment config when the checkout opens', async () => {
    const { store } = renderWithStore(<CheckoutFlow />, {
      checkout: { ...initialCheckoutState, step: 'details' },
    });
    await act(() => Promise.resolve());
    expect(paymentConfigApi.get).toHaveBeenCalledTimes(1);
    expect(store.getState().paymentConfig.data).toEqual(aPaymentConfig());
  });

  it('tokenizes the card in the browser and moves to the summary', async () => {
    const fetchMock = mockFetch(jsonResponse({ data: { id: 'tok_new_1111' } }, { status: 201 }));
    const user = userEvent.setup();
    const { store } = renderFlow({ step: 'details', delivery: aDelivery() });

    await user.type(screen.getByLabelText('Número de tarjeta'), '5555555555554444');
    await user.type(screen.getByLabelText('Nombre en la tarjeta'), 'Ana Pérez');
    await user.type(screen.getByLabelText('Vence (MM/AA)'), '1230');
    await user.type(screen.getByLabelText('CVC'), '123');
    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }));

    expect(await screen.findByRole('dialog', { name: 'Resumen de pago' })).toHaveTextContent('•••• 4444');
    expect(fetchMock).toHaveBeenCalledWith('https://gateway.test/v1/tokens/cards', expect.anything());
    expect(store.getState().checkout.card).toEqual({
      token: 'tok_new_1111',
      brand: 'MASTERCARD',
      last4: '4444',
      holderName: 'Ana Pérez',
    });
    expect(JSON.stringify(store.getState())).not.toContain('5555555555554444');
    expect(await screen.findByText(/Pagar \$\s?202\.900/)).toBeInTheDocument();
    expect(quoteApi.get).toHaveBeenCalledWith([{ productId: 'p-1', quantity: 1 }]);
  });

  it('fetches the payment config on demand if it is not loaded yet', async () => {
    mockFetch(jsonResponse({ data: { id: 'tok_x' } }));
    const user = userEvent.setup();
    const { store } = renderWithStore(<CheckoutFlow />, {
      checkout: { ...initialCheckoutState, step: 'details', delivery: aDelivery() },
      paymentConfig: { data: null, status: 'failed' },
    });
    await user.type(screen.getByLabelText('Número de tarjeta'), '4242424242424242');
    await user.type(screen.getByLabelText('Nombre en la tarjeta'), 'Ana Pérez');
    await user.type(screen.getByLabelText('Vence (MM/AA)'), '1230');
    await user.type(screen.getByLabelText('CVC'), '123');
    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }));
    await screen.findByRole('dialog', { name: 'Resumen de pago' });
    expect(store.getState().checkout.card?.token).toBe('tok_x');
  });

  it('reports a gateway outage while tokenizing', async () => {
    jest.spyOn(paymentConfigApi, 'get').mockRejectedValue(new Error('down'));
    const user = userEvent.setup();
    renderWithStore(<CheckoutFlow />, {
      checkout: { ...initialCheckoutState, step: 'details', delivery: aDelivery() },
      paymentConfig: { data: null, status: 'failed' },
    });
    await user.type(screen.getByLabelText('Número de tarjeta'), '4242424242424242');
    await user.type(screen.getByLabelText('Nombre en la tarjeta'), 'Ana Pérez');
    await user.type(screen.getByLabelText('Vence (MM/AA)'), '1230');
    await user.type(screen.getByLabelText('CVC'), '123');
    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos conectar con la pasarela');
  });

  it('lets the user edit the details from the summary', async () => {
    const { store } = renderFlow(atSummary);
    await userEvent.click(screen.getByRole('button', { name: 'Editar datos' }));
    expect(store.getState().checkout.step).toBe('details');
  });

  it('shows a pending quote instead of one for another cart', () => {
    jest.spyOn(quoteApi, 'get').mockReturnValue(new Promise(() => {}));
    renderWithStore(
      <CheckoutFlow />,
      {
        checkout: { ...initialCheckoutState, ...atSummary },
        paymentConfig: loadedConfig,
        quote: { data: aQuote(), status: 'succeeded', error: null, key: 'p-1:1' },
      },
      [aCartLine({ quantity: 2 })],
    );
    expect(screen.getByText('Calculando…')).toBeInTheDocument();
    expect(quoteApi.get).toHaveBeenCalledWith([{ productId: 'p-1', quantity: 2 }]);
  });

  it('sends the customer back to the cart when a product ran out', async () => {
    jest.spyOn(quoteApi, 'get').mockRejectedValue(new HttpError(409, 'Only 0 unit(s)'));
    const { store } = renderFlow(atSummary);
    await userEvent.click(await screen.findByRole('button', { name: 'Revisar carrito' }));
    expect(store.getState().checkout.step).toBe('product');
    expect(store.getState().cart.isOpen).toBe(true);
  });

  it('retries the quote after an error', async () => {
    jest.spyOn(quoteApi, 'get').mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(aQuote());
    renderFlow(atSummary);
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText(/Pagar \$\s?202\.900/)).toBeInTheDocument();
  });

  it('pays, polls the transaction until it is final, empties the cart and refreshes the store', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    jest.spyOn(transactionApi, 'create').mockResolvedValue(aTransaction());
    jest
      .spyOn(transactionApi, 'get')
      .mockResolvedValueOnce(aTransaction())
      .mockResolvedValueOnce(
        aTransaction({ status: 'APPROVED', delivery: { id: 'd-1', status: 'PREPARING' } }),
      );
    const { store, queryClient } = renderFlow(atSummary);
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await user.click(screen.getByRole('checkbox'));
    await user.click(await screen.findByRole('button', { name: /Pagar \$\s?202\.900/ }));

    expect(await screen.findByRole('dialog', { name: 'Estado del pago' })).toHaveTextContent(
      'Procesando tu pago',
    );
    const [request, key] = (transactionApi.create as jest.Mock).mock.calls[0];
    expect(request).toEqual({
      items: [{ productId: 'p-1', quantity: 1 }],
      customer: { fullName: 'Ana Pérez', email: 'ana@example.com', phone: '3001234567' },
      delivery: { address: 'Calle 10 # 20-30', city: 'Medellín', region: 'Antioquia' },
      cardToken: 'tok_test_4242',
      termsAccepted: true,
    });
    expect(key).toBe(store.getState().checkout.idempotencyKey);
    expect(screen.queryByRole('button', { name: 'Seguir comprando' })).not.toBeInTheDocument();

    await act(() => jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS));
    await act(() => jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS));
    expect(screen.getByText('¡Pago aprobado!')).toBeInTheDocument();
    expect(screen.getByText('CS-M4XQ2Z-1A2B3C4D')).toBeInTheDocument();
    expect(transactionApi.get).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('button', { name: 'Seguir comprando' }));
    expect(store.getState().checkout).toEqual(initialCheckoutState);
    expect(store.getState().cart.lines).toEqual([]);
    expect(store.getState().transaction.data).toBeNull();
    // Step 5: the cached catalogue is invalidated so the stock is fetched again.
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['products'] });
  });

  it('shows a declined payment with its reason', async () => {
    jest
      .spyOn(transactionApi, 'create')
      .mockResolvedValue(aTransaction({ status: 'DECLINED', statusMessage: 'Fondos insuficientes' }));
    const user = userEvent.setup();
    const { store } = renderFlow(atSummary);
    await user.click(screen.getByRole('checkbox'));
    await user.click(await screen.findByRole('button', { name: /Pagar \$\s?202\.900/ }));
    expect(await screen.findByText('Pago rechazado')).toBeInTheDocument();
    expect(screen.getByText('Fondos insuficientes')).toBeInTheDocument();

    // Declined: the cart stays so the customer can try another card.
    await user.click(screen.getByRole('button', { name: 'Volver a la tienda' }));
    expect(store.getState().checkout.step).toBe('product');
    expect(store.getState().cart.lines).toEqual([aCartLine()]);
  });

  it('keeps the same idempotency key when a failed payment is retried', async () => {
    const create = jest
      .spyOn(transactionApi, 'create')
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(aTransaction({ status: 'ERROR' }));
    const user = userEvent.setup();
    renderFlow(atSummary);
    await user.click(screen.getByRole('checkbox'));
    const pay = await screen.findByRole('button', { name: /Pagar \$\s?202\.900/ });
    await user.click(pay);
    expect(await screen.findByRole('alert')).toHaveTextContent('no se te cobrará dos veces');
    await user.click(pay);
    expect(await screen.findByText('No pudimos procesar tu pago')).toBeInTheDocument();
    expect(create.mock.calls[0][1]).toBe(create.mock.calls[1][1]);
  });

  it('resumes polling a restored transaction and lets the user check again after the limit', async () => {
    jest.useFakeTimers();
    jest.spyOn(transactionApi, 'get').mockResolvedValue(aTransaction());
    renderFlow({ ...atSummary, step: 'status', transactionId: aTransaction().id });
    expect(screen.getByText('Consultando la transacción…')).toBeInTheDocument();

    for (let i = 0; i < MAX_POLLS + 1; i += 1) {
      await act(() => jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS));
    }
    expect(transactionApi.get).toHaveBeenCalledTimes(MAX_POLLS);
    expect(screen.getByText('Tu pago sigue en proceso con el banco.')).toBeInTheDocument();

    await act(() => screen.getByRole('button', { name: 'Consultar de nuevo' }).click());
    await act(() => jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS));
    expect(transactionApi.get).toHaveBeenCalledTimes(MAX_POLLS + 1);
  });

  it('keeps polling through temporary errors', async () => {
    jest.useFakeTimers();
    jest
      .spyOn(transactionApi, 'get')
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce(aTransaction({ status: 'APPROVED' }));
    const { store } = renderFlow({ ...atSummary, step: 'status', transactionId: aTransaction().id });
    await act(() => jest.advanceTimersByTimeAsync(0));
    expect(store.getState().transaction.refreshFailed).toBe(true);
    await act(() => jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS));
    expect(screen.getByText('¡Pago aprobado!')).toBeInTheDocument();
    expect(store.getState().transaction.refreshFailed).toBe(false);
  });

  it('renders nothing on the summary step without card data', () => {
    renderFlow({ step: 'summary', card: null });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes a checkout whose cart is empty (emptied in another tab or old data)', async () => {
    const { store } = renderWithStore(
      <CheckoutFlow />,
      { checkout: { ...initialCheckoutState, step: 'details' }, paymentConfig: loadedConfig },
      [],
    );
    await act(() => Promise.resolve());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(store.getState().checkout).toEqual(initialCheckoutState);
  });

  it('keeps showing the status of a paid order even if the cart is empty', () => {
    jest.spyOn(transactionApi, 'get').mockReturnValue(new Promise(() => {}));
    renderWithStore(
      <CheckoutFlow />,
      {
        checkout: { ...initialCheckoutState, ...atSummary, step: 'status', transactionId: aTransaction().id },
        paymentConfig: loadedConfig,
      },
      [],
    );
    expect(screen.getByRole('dialog', { name: 'Estado del pago' })).toBeInTheDocument();
  });
});

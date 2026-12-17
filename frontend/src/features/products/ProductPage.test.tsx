import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { aProduct } from '../../../test/fixtures';
import { renderWithStore } from '../../../test/renderWithStore';
import { ProductPage } from './ProductPage';
import { productsApi } from './productsApi';

describe('ProductPage', () => {
  afterEach(() => jest.restoreAllMocks());

  it('loads and shows products with price and stock', async () => {
    jest
      .spyOn(productsApi, 'list')
      .mockResolvedValue([aProduct(), aProduct({ id: 'p-2', name: 'Parlante', stock: 0 })]);
    renderWithStore(<ProductPage />);

    expect(screen.getByText('Cargando productos…')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Audífonos Pulse' })).toBeInTheDocument();
    expect(screen.getByText('12 disponibles')).toBeInTheDocument();
    expect(screen.getByText('Agotado')).toBeInTheDocument();
    expect(screen.getByAltText('Audífonos Pulse')).toHaveAttribute('loading', 'lazy');
  });

  it('shows an empty state', async () => {
    jest.spyOn(productsApi, 'list').mockResolvedValue([]);
    renderWithStore(<ProductPage />);
    expect(await screen.findByText('No hay productos disponibles.')).toBeInTheDocument();
  });

  it('shows the error and retries', async () => {
    const list = jest
      .spyOn(productsApi, 'list')
      .mockRejectedValueOnce(new Error('API caída'))
      .mockResolvedValueOnce([aProduct()]);
    renderWithStore(<ProductPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('API caída');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('heading', { name: 'Audífonos Pulse' })).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('does not refetch when products are already loaded', () => {
    const list = jest.spyOn(productsApi, 'list');
    renderWithStore(<ProductPage />, {
      products: { items: [aProduct()], status: 'succeeded', error: null },
    });
    expect(screen.getByRole('heading', { name: 'Audífonos Pulse' })).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });
});

describe('ProductPage buy button', () => {
  it('starts the checkout and is disabled when sold out', async () => {
    const { store } = renderWithStore(<ProductPage />, {
      products: {
        items: [aProduct(), aProduct({ id: 'p-2', name: 'Parlante', stock: 0 })],
        status: 'succeeded',
        error: null,
      },
    });
    expect(screen.getByRole('button', { name: 'Pagar Parlante con tarjeta de crédito' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Pagar Audífonos Pulse con tarjeta de crédito' }));
    expect(store.getState().checkout).toMatchObject({ step: 'details', productId: 'p-1' });
  });
});

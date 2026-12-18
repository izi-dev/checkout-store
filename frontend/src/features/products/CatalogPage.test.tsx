import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { aProduct, aProductPage, someCategories } from '../../../test/fixtures';
import { liveObservers, scrollIntoView } from '../../../test/intersectionObserver';
import { PRELOAD_MARGIN } from '../../shared/hooks/useInfiniteScroll';
import { renderWithStore } from '../../../test/renderWithStore';
import { createQueryClient } from '../../app/queryClient';
import { CatalogPage } from './CatalogPage';
import { SEARCH_DEBOUNCE_MS } from './CatalogToolbar';
import { productsApi } from './productsApi';

const pulse = aProduct({ compareAtPriceInCents: 22_990_000 });
const fit = aProduct({ id: 'p-2', name: 'Audífonos Fit', stock: 3, rating: 4.2, reviewCount: 87 });
const halo = aProduct({ id: 'p-3', name: 'Anillo Halo', category: 'wearables', stock: 0 });
const last = aProduct({ id: 'p-4', name: 'Hub Link', stock: 1 });

const searchMock = () => jest.spyOn(productsApi, 'search');
const lastFilters = () => (productsApi.search as jest.Mock).mock.lastCall[0];

/** Observers that load the next page (the toolbar has its own, for the pinned shadow). */
const pageLoaders = () =>
  liveObservers().filter((observer) => observer.options?.rootMargin === PRELOAD_MARGIN);

describe('CatalogPage', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
    jest.spyOn(productsApi, 'categories').mockResolvedValue(someCategories());
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('shows skeletons, then the products with brand, category, rating, price, sale and stock', async () => {
    searchMock().mockResolvedValue(aProductPage([pulse, fit, halo, last]));
    renderWithStore(<CatalogPage />);

    expect(screen.getByLabelText('Cargando productos')).toHaveAttribute('aria-busy', 'true');
    const card = (await screen.findByRole('heading', { name: 'Audífonos Pulse' })).closest('article')!;
    expect(within(card).getByText('Sonik')).toBeInTheDocument();
    expect(await within(card).findByText('· Audio')).toBeInTheDocument();
    expect(
      within(card).getByRole('img', { name: 'Calificación 4,6 de 5, 312 opiniones' }),
    ).toBeInTheDocument();
    expect(within(card).getByLabelText('17% de descuento')).toHaveTextContent('−17%');
    expect(within(card).getByLabelText('Precio anterior')).toHaveTextContent(/229\.900/);
    // Plenty of stock: no note, only low stock is worth mentioning.
    expect(within(card).queryByText(/unidad/)).not.toBeInTheDocument();
    expect(screen.getByText('Quedan 3 unidades')).toBeInTheDocument();
    expect(screen.getByText('Queda 1 unidad')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Anillo Halo: Agotado' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Mostrando 4 de 4 productos');
    // First row loads at once (LCP); the rest of the grid lazily.
    expect(screen.getByAltText('Audífonos Pulse')).toHaveAttribute('loading', 'eager');
  });

  it('searches as you type (debounced) and keeps the search in the URL', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    searchMock().mockResolvedValue(aProductPage([pulse]));
    renderWithStore(<CatalogPage />);
    await screen.findByRole('heading', { name: 'Audífonos Pulse' });

    await user.type(screen.getByRole('searchbox', { name: 'Buscar productos' }), 'audi');
    expect(productsApi.search).toHaveBeenCalledTimes(1); // no request per keystroke
    await act(() => jest.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS));
    expect(productsApi.search).toHaveBeenCalledTimes(2);
    expect(lastFilters()).toMatchObject({ search: 'audi' });
    expect(window.location.search).toBe('?q=audi');

    await user.click(screen.getByRole('button', { name: 'Borrar búsqueda' }));
    await act(() => jest.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS));
    expect(window.location.search).toBe('');

    await user.type(screen.getByRole('searchbox'), 'x{Escape}');
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('filters by category, price, stock and sort, and clears everything', async () => {
    const user = userEvent.setup();
    searchMock().mockResolvedValue(aProductPage([pulse]));
    renderWithStore(<CatalogPage />);
    await screen.findByRole('heading', { name: 'Audífonos Pulse' });

    const audio = await screen.findByRole('button', { name: /^Audio/ });
    await user.click(audio);
    expect(audio).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '$100.000 a $300.000' }));
    expect(screen.getByRole('list', { name: 'Filtros activos' })).toHaveTextContent('$100.000 a $300.000');
    await user.selectOptions(screen.getByLabelText('Ordenar por'), 'price_asc');
    await user.click(screen.getByRole('switch', { name: 'Solo disponibles' }));
    await waitFor(() =>
      expect(lastFilters()).toEqual({
        search: '',
        category: 'audio',
        price: '100-300',
        inStock: true,
        sort: 'price_asc',
      }),
    );
    expect(window.location.search).toBe('?categoria=audio&precio=100-300&disponibles=1&orden=price_asc');

    await user.click(audio); // second click removes the category
    expect(audio).toHaveAttribute('aria-pressed', 'false');
    // Each active filter is a tag that removes just that filter.
    await user.click(screen.getByRole('button', { name: 'Quitar filtro: Disponibles' }));
    expect(lastFilters()).toMatchObject({ inStock: false, price: '100-300' });
    await user.click(screen.getByRole('switch', { name: 'Solo disponibles' }));
    await user.click(screen.getByRole('button', { name: 'Limpiar filtros (2)' }));
    expect(window.location.search).toBe('');
    expect(screen.getByRole('button', { name: 'Todo' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('restores filters from the URL and from the back button, using the cache', async () => {
    window.history.replaceState(null, '', '/?categoria=wearables');
    searchMock().mockResolvedValue(aProductPage([halo]));
    const user = userEvent.setup();
    // Same freshness as production (30 s): a visited filter is not requested again.
    renderWithStore(<CatalogPage />, undefined, createQueryClient());
    await screen.findByRole('heading', { name: 'Anillo Halo' });
    expect(lastFilters()).toMatchObject({ category: 'wearables' });

    await user.click(await screen.findByRole('button', { name: 'Todo' }));
    await waitFor(() => expect(lastFilters()).toMatchObject({ category: null }));
    const calls = (productsApi.search as jest.Mock).mock.calls.length;

    act(() => {
      window.history.back();
    });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Wearables/ })).toHaveAttribute('aria-pressed', 'true'),
    );
    expect(productsApi.search).toHaveBeenCalledTimes(calls); // served from cache
  });

  it('shows an empty state that offers to clear the filters', async () => {
    window.history.replaceState(null, '', '/?q=zzz');
    searchMock().mockResolvedValue(aProductPage([]));
    renderWithStore(<CatalogPage />);
    expect(await screen.findByText('No encontramos productos con esos filtros')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Sin resultados');
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect(window.location.search).toBe('');
    expect(screen.getByRole('searchbox')).toHaveValue('');
    // The pending debounced search must not bring the old text back.
    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS + 50));
    expect(window.location.search).toBe('');
  });

  it('shows an empty state without the clear button when nothing is filtered', async () => {
    searchMock().mockResolvedValue(aProductPage([]));
    renderWithStore(<CatalogPage />);
    await screen.findByText('No encontramos productos con esos filtros');
    expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).not.toBeInTheDocument();
  });

  it('shows the error and retries', async () => {
    searchMock()
      .mockRejectedValueOnce(new Error('API caída'))
      .mockResolvedValueOnce(aProductPage([pulse]));
    renderWithStore(<CatalogPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('API caída');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'Audífonos Pulse' })).toBeInTheDocument();
  });

  it('loads the next page by itself when the end of the list scrolls into view', async () => {
    searchMock()
      .mockResolvedValueOnce(aProductPage([pulse], { total: 2, totalPages: 2, pageSize: 1 }))
      .mockResolvedValueOnce(aProductPage([fit], { total: 2, totalPages: 2, pageSize: 1, page: 2 }));
    renderWithStore(<CatalogPage />);
    await screen.findByRole('heading', { name: 'Audífonos Pulse' });
    expect(screen.getByRole('status')).toHaveTextContent('Mostrando 1 de 2 productos');
    expect(screen.queryByRole('button', { name: /Ver más/ })).not.toBeInTheDocument();

    // Leaving the viewport does nothing; entering it (800px early) loads page 2.
    expect(pageLoaders()).toHaveLength(1);
    scrollIntoView(false);
    expect(productsApi.search).toHaveBeenCalledTimes(1);

    scrollIntoView();
    expect(await screen.findByRole('heading', { name: 'Audífonos Fit' })).toBeInTheDocument();
    expect((productsApi.search as jest.Mock).mock.calls[1][1]).toBe(2);
    expect(screen.getByRole('status')).toHaveTextContent('Mostrando 2 de 2 productos');
    expect(screen.getByText('Viste los 2 productos')).toBeInTheDocument();
    expect(pageLoaders()).toHaveLength(0);
  });

  it('shows a shadow on the toolbar once it is pinned under the header', async () => {
    searchMock().mockResolvedValue(aProductPage([pulse]));
    const { container } = renderWithStore(<CatalogPage />);
    await screen.findByRole('heading', { name: 'Audífonos Pulse' });
    const toolbar = container.querySelector('.toolbar')!;
    scrollIntoView(false);
    expect(toolbar).toHaveClass('is-stuck');
    scrollIntoView(true);
    expect(toolbar).not.toHaveClass('is-stuck');
  });

  it('offers a retry when the next page fails', async () => {
    searchMock()
      .mockResolvedValueOnce(aProductPage([pulse], { total: 2, totalPages: 2, pageSize: 1 }))
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce(aProductPage([fit], { total: 2, totalPages: 2, pageSize: 1, page: 2 }));
    renderWithStore(<CatalogPage />);
    await screen.findByRole('heading', { name: 'Audífonos Pulse' });
    scrollIntoView();
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar más productos.');
    // No retry loop while the error is shown.
    expect(pageLoaders()).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'Audífonos Fit' })).toBeInTheDocument();
  });

  it('adds a product to the cart with visible feedback', async () => {
    searchMock().mockResolvedValue(aProductPage([pulse]));
    const { store } = renderWithStore(<CatalogPage />);
    const add = await screen.findByRole('button', { name: 'Agregar Audífonos Pulse al carrito' });
    await userEvent.click(add);
    expect(store.getState().cart.lines).toEqual([expect.objectContaining({ productId: 'p-1', quantity: 1 })]);
    expect(add).toHaveTextContent('Agregado');
  });

  it('disables adding a sold out product or more units than in stock', async () => {
    searchMock().mockResolvedValue(
      aProductPage([
        aProduct({ id: 'p-0', name: 'Anillo Halo', stock: 0 }),
        aProduct({ id: 'p-2', name: 'Reloj', stock: 1 }),
      ]),
    );
    renderWithStore(<CatalogPage />);
    expect(await screen.findByRole('button', { name: 'Anillo Halo: Agotado' })).toBeDisabled();
    expect(screen.getByText('Sin stock por ahora')).toBeInTheDocument();
    expect(screen.getByText('Queda 1 unidad')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Agregar Reloj al carrito' }));
    expect(screen.getByRole('button', { name: 'Reloj: Máximo en el carrito' })).toBeDisabled();
  });
});

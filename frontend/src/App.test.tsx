import { screen } from '@testing-library/react';
import { aProductPage, someCategories } from '../test/fixtures';
import { renderWithStore } from '../test/renderWithStore';
import { App } from './App';
import { productsApi } from './features/products/productsApi';

describe('App', () => {
  it('renders the layout: header with cart, hero, catalogue, about me and footer', async () => {
    jest.spyOn(productsApi, 'search').mockResolvedValue(aProductPage([]));
    jest.spyOn(productsApi, 'categories').mockResolvedValue(someCategories());
    renderWithStore(<App />);

    expect(screen.getByRole('link', { name: 'Checkout Store, inicio' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute('href', '#contenido');
    expect(screen.getByRole('link', { name: 'Sobre mí' })).toHaveAttribute('href', '#sobre-mi');
    expect(screen.getByRole('button', { name: 'Carrito vacío' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Tecnología para tu día a día.' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Beneficios' }).children).toHaveLength(3);

    const about = screen.getByRole('region', { name: 'Hola, soy Freddy Vargas' });
    expect(about).toHaveAttribute('id', 'sobre-mi');
    expect(about).toHaveTextContent('Desarrollador full stack');
    expect(about).not.toHaveTextContent('Tech Lead');
    for (const link of screen.getAllByRole('link', { name: 'LinkedIn' })) {
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }

    expect(screen.getByRole('contentinfo')).toHaveTextContent('Desarrollado por Freddy Vargas');
    expect(await screen.findByText('No encontramos productos con esos filtros')).toBeInTheDocument();
  });
});

import { screen } from '@testing-library/react';
import { renderWithStore } from '../test/renderWithStore';
import { App } from './App';
import { aProduct } from '../test/fixtures';

describe('App', () => {
  it('renders the layout with the product page', () => {
    renderWithStore(<App />, {
      products: { items: [aProduct()], status: 'succeeded', error: null },
    });
    expect(screen.getByText('Checkout Store')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Productos' })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Desarrollado por Freddy Vargas');
    expect(screen.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('rel', 'noopener noreferrer');
  });
});

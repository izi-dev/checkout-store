import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Backdrop } from './Backdrop';

describe('Backdrop', () => {
  it('renders back and front layers in a labelled dialog', () => {
    render(<Backdrop title="Resumen" onClose={jest.fn()} back={<p>Contexto</p>} front={<p>Detalle</p>} />);
    const dialog = screen.getByRole('dialog', { name: 'Resumen' });
    expect(dialog).toHaveTextContent('Contexto');
    expect(dialog).toHaveTextContent('Detalle');
    expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus();
  });

  it('closes with the close button and Escape', async () => {
    const onClose = jest.fn();
    render(<Backdrop title="Resumen" onClose={onClose} back={null} front={null} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Modal } from './Modal';

describe('Modal', () => {
  const renderModal = (onClose = jest.fn()) => {
    const utils = render(
      <Modal title="Pago" onClose={onClose}>
        <input aria-label="Campo" />
      </Modal>,
    );
    return { onClose, ...utils };
  };

  it('renders an accessible dialog, focuses the first field and locks scroll', () => {
    const { unmount } = renderModal();
    expect(screen.getByRole('dialog', { name: 'Pago' })).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByLabelText('Campo')).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('focuses the close button when there are no fields', () => {
    render(
      <Modal title="Info" onClose={jest.fn()}>
        <p>Sin campos</p>
      </Modal>,
    );
    expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus();
  });

  it('closes with the close button, Escape and a backdrop click', async () => {
    const { onClose } = renderModal();
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.keyDown(document, { key: 'Enter' });
    fireEvent.mouseDown(screen.getByTestId('modal-backdrop'));
    fireEvent.mouseDown(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});

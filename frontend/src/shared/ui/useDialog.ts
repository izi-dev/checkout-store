import { useEffect, type RefObject } from 'react';

/**
 * Shared dialog behaviour: locks page scroll, closes on Escape and moves focus
 * into the dialog (first form field, otherwise the first button).
 */
export const useDialog = (panelRef: RefObject<HTMLElement | null>, onClose: () => void) => {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const panel = panelRef.current;
    (
      panel?.querySelector<HTMLElement>('input, select, textarea') ??
      panel?.querySelector<HTMLElement>('button')
    )?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [panelRef, onClose]);
};

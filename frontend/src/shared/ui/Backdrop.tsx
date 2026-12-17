import { useId, useRef, type ReactNode } from 'react';
import { useDialog } from './useDialog';
import './Backdrop.css';

interface BackdropProps {
  title: string;
  onClose: () => void;
  /** Back layer: context the user can revisit (e.g. payment and delivery details). */
  back: ReactNode;
  /** Front layer: the main content and its primary action. */
  front: ReactNode;
}

/** Material "backdrop" pattern: a back layer with context and a front layer sliding over it. */
export function Backdrop({ title, onClose, back, front }: BackdropProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useDialog(panelRef, onClose);

  return (
    <div ref={panelRef} className="backdrop" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <section className="backdrop__back">
        <header className="backdrop__header">
          <h2 id={titleId} className="backdrop__title">
            {title}
          </h2>
          <button type="button" className="backdrop__close" aria-label="Cerrar" onClick={onClose}>
            ×
          </button>
        </header>
        <div className="backdrop__back-content">{back}</div>
      </section>
      <section className="backdrop__front">{front}</section>
    </div>
  );
}

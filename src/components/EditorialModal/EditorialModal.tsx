import { useEffect, type ReactNode } from 'react';

import { CloseIcon } from '../icons';
import './EditorialModal.scss';

interface EditorialModalProps {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Shared editorial paper & ceramic dialog with Escape-to-close support and
 * crisp ink-black offset framing.
 */
export default function EditorialModal({ title, eyebrow, onClose, children }: EditorialModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="ed-modal"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div className="ed-modal__card" onClick={(e) => e.stopPropagation()}>
        <div className="ed-modal__head">
          <div className="ed-modal__headings">
            {eyebrow && <span className="ed-modal__eyebrow">{eyebrow}</span>}
            <h2 className="ed-modal__title">{title}</h2>
          </div>
          <button
            type="button"
            className="ed-modal__close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="ed-modal__body">{children}</div>
      </div>
    </div>
  );
}

import React from 'react';

interface ConfirmActionModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'success' | 'danger' | 'accent';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'primary',
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  const btnClass =
    variant === 'danger'
      ? 'kiz-btn-danger'
      : variant === 'success'
      ? 'kiz-btn-success'
      : variant === 'accent'
      ? 'kiz-btn-accent'
      : 'kiz-btn-primary';

  return (
    <div
      className="kiz-modal-backdrop"
      style={{ zIndex: 1300 }}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-action-title"
      aria-describedby="confirm-action-desc"
      onClick={onCancel}
    >
      <div
        className="kiz-modal"
        style={{ maxWidth: 460, height: 'auto', maxHeight: '90vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kiz-modal-header">
          <h2 id="confirm-action-title" style={{ fontSize: '1.05rem', color: 'var(--kiz-primary)', margin: 0 }}>
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="kiz-btn kiz-btn-ghost kiz-btn-sm"
            style={{ fontSize: '1.25rem', padding: '0.2rem 0.5rem' }}
            aria-label="Cancelar confirmación"
          >
            &times;
          </button>
        </div>

        <div className="kiz-modal-body" style={{ padding: '1.25rem 1.5rem' }}>
          <p id="confirm-action-desc" style={{ fontSize: '0.92rem', color: 'var(--kiz-text)', lineHeight: 1.5, margin: 0 }}>
            {message}
          </p>
        </div>

        <div className="kiz-modal-footer">
          <button
            type="button"
            onClick={onCancel}
            className="kiz-btn kiz-btn-secondary"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`kiz-btn ${btnClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

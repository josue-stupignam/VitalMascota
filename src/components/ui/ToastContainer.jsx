import React from 'react';
import { AlertCircle, CheckCircle2, Info, RotateCcw, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

const ICONOS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

export default function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => {
        const Icono = ICONOS[toast.type] || Info;
        return (
          <div
            key={toast.id}
            className={`toast-item toast-${toast.type}`}
            role={toast.type === 'error' ? 'alert' : 'status'}
          >
            <Icono size={17} className="toast-icon" aria-hidden="true" />
            <span className="toast-message">{toast.message}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                className="toast-action"
                onClick={async () => {
                  const fn = toast.onAction;
                  dismissToast(toast.id);
                  await fn();
                }}
              >
                <RotateCcw size={13} aria-hidden="true" /> {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              className="toast-close"
              onClick={() => dismissToast(toast.id)}
              aria-label="Cerrar aviso"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

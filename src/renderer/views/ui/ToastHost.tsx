/**
 * renderer/views/ui/ToastHost -- Prop-driven non-blocking bottom-right notification stack.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; NEVER imports model/ or stores)
 * Invariant: Strictly prop-driven; ControlRoot connects toasts-store at Rank 6 without coupling this leaf.
 */
import IconAlertCircle from '@tabler/icons-react/icons/IconAlertCircle';
import IconAlertTriangle from '@tabler/icons-react/icons/IconAlertTriangle';
import IconCircleCheck from '@tabler/icons-react/icons/IconCircleCheck';
import IconInfoCircle from '@tabler/icons-react/icons/IconInfoCircle';
import IconX from '@tabler/icons-react/icons/IconX';
import type { ReactNode } from 'react';
import './overlays.css';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  detail?: string;
}

export interface ToastHostProps {
  toasts: ToastItem[];
  onDismiss?: (id: string) => void;
  variant?: string;
  className?: string;
}

const TOAST_ICONS: Record<ToastTone, ReactNode> = {
  info: <IconInfoCircle size={18} stroke={2} />,
  success: <IconCircleCheck size={18} stroke={2} />,
  warning: <IconAlertTriangle size={18} stroke={2} />,
  error: <IconAlertCircle size={18} stroke={2} />
};

/**
 * Render non-blocking bottom-right toast notifications from an immutable prop list.
 */
export const ToastHost = ({ toasts, onDismiss, variant, className }: ToastHostProps) => {
  return (
    <div
      className={className ? `ui-toast-host ${className}` : 'ui-toast-host'}
      role="region"
      aria-label="Notifications"
      data-variant={variant}
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="ui-toast"
          data-tone={toast.tone}
          role={toast.tone === 'error' ? 'alert' : 'status'}
        >
          <span className="ui-toast-icon" aria-hidden="true">
            {TOAST_ICONS[toast.tone]}
          </span>
          <div className="ui-toast-body">
            <div className="ui-toast-title">{toast.title}</div>
            {toast.detail && <div className="ui-toast-detail">{toast.detail}</div>}
          </div>
          {onDismiss && (
            <button
              type="button"
              className="ui-toast-dismiss"
              aria-label={`Dismiss ${toast.title}`}
              onClick={() => onDismiss(toast.id)}
            >
              <IconX size={14} stroke={2} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
};

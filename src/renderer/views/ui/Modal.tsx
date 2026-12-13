/**
 * renderer/views/ui/Modal -- Focus-trapped portaled dialog primitive built on Radix Dialog.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; NEVER imports model/ or stores)
 * Invariant: Closes cleanly via Escape, scrim click, or explicit header close button; uses --overlay-scrim backdrop.
 */
import * as RadixDialog from '@radix-ui/react-dialog';
import IconX from '@tabler/icons-react/icons/IconX';
import type { ReactNode } from 'react';
import './overlays.css';

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: string;
  footer?: ReactNode;
  variant?: 'default' | 'danger';
  children: ReactNode;
  className?: string;
}

/**
 * Render a focus-trapped modal dialog portaled to document.body with scrim backdrop and explicit footer actions.
 * Side effect: manages document focus trapping and body scroll lock while open.
 */
export const Modal = ({
  open,
  onOpenChange,
  title,
  description,
  footer,
  variant = 'default',
  children,
  className
}: ModalProps) => {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="ui-modal-overlay" />
        <RadixDialog.Content
          className={className ? `ui-modal-content ${className}` : 'ui-modal-content'}
          data-variant={variant}
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div className="ui-modal-header">
            <RadixDialog.Title className="ui-modal-title">{title}</RadixDialog.Title>
            <RadixDialog.Close asChild>
              <button type="button" className="ui-modal-close" aria-label="Close">
                <IconX size={16} stroke={2} />
              </button>
            </RadixDialog.Close>
          </div>
          {description && (
            <RadixDialog.Description className="ui-modal-description">
              {description}
            </RadixDialog.Description>
          )}
          <div className="ui-modal-body">{children}</div>
          {footer !== undefined && <div className="ui-modal-footer">{footer}</div>}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
};

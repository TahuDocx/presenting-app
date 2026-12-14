/**
 * renderer/views/control/ConfirmDangerModal -- Studio-wide danger confirmation dialog guarding destructive delete/remove/reset actions.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/Modal, Button, and control-store)
 * Invariant: Renders red danger border + warning icon + explicit verb CTA; Escape or Cancel safely aborts without mutating state.
 */
import IconAlertTriangle from '@tabler/icons-react/icons/IconAlertTriangle';
import { useControlStore } from '../../model/stores/control-store';
import { Button, Modal } from '../ui';

/**
 * Render the active studio-wide danger confirmation modal when `control-store.pendingConfirm` is set.
 */
export function ConfirmDangerModal() {
  const pending = useControlStore((s) => s.pendingConfirm);
  const cancelDangerConfirm = useControlStore((s) => s.cancelDangerConfirm);
  const acceptDangerConfirm = useControlStore((s) => s.acceptDangerConfirm);

  return (
    <Modal
      open={pending !== null}
      onOpenChange={(next_open) => {
        if (!next_open) {
          cancelDangerConfirm();
        }
      }}
      variant="danger"
      title={
        <span className="studio-danger-modal-title">
          <IconAlertTriangle size={18} stroke={2} aria-hidden="true" />
          <span>{pending?.title ?? 'Confirm Action'}</span>
        </span>
      }
      description={pending?.description}
      footer={
        <>
          <Button
            size="sm"
            variant="secondary"
            data-testid="confirm-danger-cancel"
            onClick={cancelDangerConfirm}
          >
            {pending?.cancelLabel ?? 'Cancel'}
          </Button>
          <Button
            size="sm"
            variant="danger"
            data-testid="confirm-danger-accept"
            onClick={() => void acceptDangerConfirm()}
          >
            {pending?.confirmLabel ?? 'Delete'}
          </Button>
        </>
      }
    >
      <div className="studio-danger-modal-body" data-testid="confirm-danger-modal">
        {pending?.detail && <p className="studio-danger-modal-detail">{pending.detail}</p>}
        {pending && !pending.alwaysPrompt && (
          <p className="studio-meta-label">
            You can turn off delete prompts in Settings ▸ General.
          </p>
        )}
      </div>
    </Modal>
  );
}

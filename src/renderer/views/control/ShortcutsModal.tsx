/**
 * renderer/views/control/ShortcutsModal -- Keyboard Shortcuts dialog wrapping ShortcutEditorBody with Reset Defaults and Done.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, ShortcutEditorBody, and control-store)
 * Invariant: While recording, the next non-modifier key combo becomes the binding (stolen from any other action); Escape cancels.
 */
import { useControlStore } from '../../model/stores/control-store';
import { Button, Modal } from '../ui';
import { ShortcutEditorBody } from './ShortcutEditorBody';

/**
 * Render the standalone Keyboard Shortcuts modal opened via `Edit ▸ Keyboard Shortcuts…`.
 */
export function ShortcutsModal() {
  const open = useControlStore((s) => s.shortcutsModalOpen);
  const setShortcutsModalOpen = useControlStore((s) => s.setShortcutsModalOpen);
  const resetShortcuts = useControlStore((s) => s.resetShortcuts);
  const requestDangerConfirm = useControlStore((s) => s.requestDangerConfirm);

  const handleRequestReset = (): void => {
    requestDangerConfirm({
      title: 'Reset Keyboard Shortcuts',
      description: 'Do you really want to reset all keyboard shortcuts to defaults?',
      detail: 'All custom key bindings you recorded will be replaced.',
      confirmLabel: 'Reset Defaults',
      onConfirm: () => resetShortcuts()
    });
  };

  return (
    <Modal
      open={open}
      onOpenChange={setShortcutsModalOpen}
      title="Keyboard Shortcuts"
      description="Add several shortcuts per action. Shortcuts never fire while typing in a text field."
      className="studio-shortcuts-modal"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={handleRequestReset}>
            Reset Defaults
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setShortcutsModalOpen(false)}>
            Done
          </Button>
        </>
      }
    >
      <ShortcutEditorBody active={open} />
    </Modal>
  );
}

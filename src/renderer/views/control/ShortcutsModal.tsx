/**
 * renderer/views/control/ShortcutsModal -- Keyboard Shortcuts dialog with Shortcut Recorder, multi-binding chips, and arrow preset.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, shared/shortcuts, and control-store)
 * Invariant: While recording, the next non-modifier key combo becomes the binding (stolen from any other action); Escape cancels.
 */
import { useEffect, useState } from 'react';
import {
  SHORTCUT_ACTION_IDS,
  SHORTCUT_ACTION_META,
  assignShortcutBinding,
  formatShortcutLabel,
  parseKeyboardEventToShortcut,
  removeShortcutBinding
} from '../../../shared/shortcuts';
import type { ShortcutActionMeta } from '../../../shared/shortcuts';
import type { ShortcutActionId, ShortcutArrowPreset } from '../../../shared/types';
import { isMacPlatform } from '../../lib/platform';
import { useControlStore } from '../../model/stores/control-store';
import { Button, Chip, Modal, Radio, RadioGroup } from '../ui';

const GROUP_ORDER: ReadonlyArray<ShortcutActionMeta['group']> = [
  'Navigation',
  'Show States',
  'Workspace',
  'Countdown',
  'Sections'
];

/**
 * Render the Keyboard Shortcuts modal: grouped action rows with removable binding chips, an Add (record) button
 * per action, the Prev/Next arrow preset, and Reset Defaults.
 * Side effect: while recording, captures window keydown before Radix/ControlRoot; saves through control-store IPC.
 */
export function ShortcutsModal() {
  const open = useControlStore((s) => s.shortcutsModalOpen);
  const shortcuts = useControlStore((s) => s.shortcuts);
  const setShortcutsModalOpen = useControlStore((s) => s.setShortcutsModalOpen);
  const saveShortcuts = useControlStore((s) => s.saveShortcuts);
  const setShortcutArrowPreset = useControlStore((s) => s.setShortcutArrowPreset);
  const resetShortcuts = useControlStore((s) => s.resetShortcuts);
  const [recording_action, setRecordingAction] = useState<ShortcutActionId | null>(null);
  const is_mac = isMacPlatform();

  useEffect(() => {
    if (!open) {
      setRecordingAction(null);
    }
  }, [open]);

  useEffect(() => {
    if (!recording_action) {
      return;
    }
    // Window capture runs before Radix's document Escape handler and ControlRoot's bubble dispatcher.
    const handleRecordKey = (event: KeyboardEvent): void => {
      event.preventDefault();
      event.stopPropagation();
      const has_modifier = event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
      if (event.key === 'Escape' && !has_modifier) {
        setRecordingAction(null);
        return;
      }
      const binding = parseKeyboardEventToShortcut(event, is_mac);
      if (!binding) {
        return;
      }
      setRecordingAction(null);
      // Blur so a recorded Space/Enter keyup cannot re-click the Add button and restart recording.
      (document.activeElement as HTMLElement | null)?.blur();
      void saveShortcuts(assignShortcutBinding(shortcuts, recording_action, binding));
    };
    window.addEventListener('keydown', handleRecordKey, true);
    return () => {
      window.removeEventListener('keydown', handleRecordKey, true);
    };
  }, [recording_action, shortcuts, saveShortcuts, is_mac]);

  return (
    <Modal
      open={open}
      onOpenChange={setShortcutsModalOpen}
      title="Keyboard Shortcuts"
      description="Add several shortcuts per action. Shortcuts never fire while typing in a text field."
      className="studio-shortcuts-modal"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => void resetShortcuts()}>
            Reset Defaults
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setShortcutsModalOpen(false)}>
            Done
          </Button>
        </>
      }
    >
      <div className="studio-shortcut-preset">
        <span className="studio-meta-label">Prev / Next arrows</span>
        <RadioGroup
          value={shortcuts.arrowPreset}
          onValueChange={(value) => void setShortcutArrowPreset(value as ShortcutArrowPreset)}
          ariaLabel="Prev / Next arrow direction"
          className="studio-shortcut-preset-options"
        >
          <Radio value="leftRight" label={'Left / Right (← / →)'} />
          <Radio value="upDown" label={'Up / Down (↑ / ↓)'} />
        </RadioGroup>
      </div>

      <div className="studio-shortcut-list">
        {GROUP_ORDER.map((group) => (
          <section key={group} className="studio-shortcut-group" aria-label={group}>
            <h3 className="studio-shortcut-group-title">{group}</h3>
            {SHORTCUT_ACTION_IDS.filter((id) => SHORTCUT_ACTION_META[id].group === group).map(
              (action_id) => {
                const label = SHORTCUT_ACTION_META[action_id].label;
                const is_recording = recording_action === action_id;
                return (
                  <div
                    key={action_id}
                    className="studio-shortcut-row"
                    data-testid={`shortcut-row-${action_id}`}
                  >
                    <span className="studio-shortcut-label">{label}</span>
                    <div className="studio-shortcut-bindings">
                      {shortcuts.bindings[action_id].map((binding) => (
                        <Chip
                          key={binding}
                          className="studio-mono"
                          onRemove={() =>
                            void saveShortcuts(removeShortcutBinding(shortcuts, action_id, binding))
                          }
                        >
                          {formatShortcutLabel(binding, is_mac)}
                        </Chip>
                      ))}
                      <Button
                        size="sm"
                        variant={is_recording ? 'primary' : 'secondary'}
                        aria-label={`Add shortcut for ${label}`}
                        data-shortcut-recording={is_recording ? 'true' : undefined}
                        onClick={() => setRecordingAction(is_recording ? null : action_id)}
                      >
                        {is_recording ? 'Press keys…' : '+ Add'}
                      </Button>
                    </div>
                  </div>
                );
              }
            )}
          </section>
        ))}
      </div>
    </Modal>
  );
}

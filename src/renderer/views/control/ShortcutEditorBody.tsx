/**
 * renderer/views/control/ShortcutEditorBody -- Shared arrow-preset and multi-binding Shortcut Recorder UI.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, shared/shortcuts, and control-store)
 * Invariant: While recording, window capture intercepts the next non-modifier key combo; Escape cancels cleanly.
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
import { Button, Chip, Radio, RadioGroup } from '../ui';

const GROUP_ORDER: ReadonlyArray<ShortcutActionMeta['group']> = [
  'Navigation',
  'Show States',
  'Workspace',
  'Countdown',
  'Sections'
];

export interface ShortcutEditorBodyProps {
  /** Reset recording state whenever the hosting modal or tab becomes hidden. */
  active: boolean;
}

/**
 * Render the Prev/Next arrow preset switcher and grouped action rows with removable binding chips and recorder buttons.
 * Side effect: binds a capture-phase `window` `keydown` listener while actively recording a shortcut.
 */
export function ShortcutEditorBody({ active }: ShortcutEditorBodyProps) {
  const shortcuts = useControlStore((s) => s.shortcuts);
  const saveShortcuts = useControlStore((s) => s.saveShortcuts);
  const setShortcutArrowPreset = useControlStore((s) => s.setShortcutArrowPreset);
  const [recording_action, setRecordingAction] = useState<ShortcutActionId | null>(null);
  const is_mac = isMacPlatform();

  useEffect(() => {
    if (!active) {
      setRecordingAction(null);
    }
  }, [active]);

  useEffect(() => {
    if (!recording_action) {
      return;
    }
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
      (document.activeElement as HTMLElement | null)?.blur();
      void saveShortcuts(assignShortcutBinding(shortcuts, recording_action, binding));
    };
    window.addEventListener('keydown', handleRecordKey, true);
    return () => {
      window.removeEventListener('keydown', handleRecordKey, true);
    };
  }, [recording_action, shortcuts, saveShortcuts, is_mac]);

  return (
    <>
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
    </>
  );
}

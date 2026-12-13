/**
 * renderer/views/control/ArrangementEditor -- Visual Song Arrangement chip sequence editor inside Inspector Groups tab.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, render/group-colors, and control-store)
 * Invariant: Persists arrangement order to song.json via control-store; supports add/repeat, remove, arrow reorder, drag reorder, and reset.
 */
import IconChevronLeft from '@tabler/icons-react/icons/IconChevronLeft';
import IconChevronRight from '@tabler/icons-react/icons/IconChevronRight';
import IconX from '@tabler/icons-react/icons/IconX';
import { useState } from 'react';
import { getSectionColorVar } from '../../render/group-colors';
import { reorderList } from '../../model/data/playlists';
import { useControlStore } from '../../model/stores/control-store';
import { Button, IconButton } from '../ui';

/**
 * Render the visual Song Arrangement chip editor for the currently open song.
 * Side effect: persists arrangement mutations via `control-store.setSongArrangement` (undoable via `history-store`).
 */
export function ArrangementEditor() {
  const active_song = useControlStore((s) => s.activeSong);
  const section_types = useControlStore((s) => s.sectionTypes);
  const setSongArrangement = useControlStore((s) => s.setSongArrangement);
  const read_only = useControlStore((s) => s.libraryLock.readOnly);
  const [drag_index, setDragIndex] = useState<number | null>(null);

  if (!active_song || active_song.sections.length === 0) {
    return null;
  }

  const canonical_labels = active_song.sections.map((sec) => sec.label);
  const has_custom_arrangement = Boolean(active_song.arrangement && active_song.arrangement.length > 0);
  const current_order = has_custom_arrangement ? active_song.arrangement! : canonical_labels;

  const findSectionType = (label: string): string => {
    const match = active_song.sections.find(
      (sec) => sec.label.toLowerCase() === label.toLowerCase()
    );
    return match?.type ?? 'other';
  };

  const commitOrder = (next_order: string[]): void => {
    if (read_only) {
      return;
    }
    void setSongArrangement(active_song.slug, next_order.length > 0 ? next_order : null);
  };

  const handleMove = (index: number, delta: -1 | 1): void => {
    const target_index = index + delta;
    if (target_index < 0 || target_index >= current_order.length) {
      return;
    }
    commitOrder(reorderList(current_order, index, target_index));
  };

  const handleRemove = (index: number): void => {
    if (current_order.length <= 1) {
      return;
    }
    const next = current_order.filter((_item, idx) => idx !== index);
    commitOrder(next);
  };

  const handleAppend = (label: string): void => {
    commitOrder([...current_order, label]);
  };

  const handleReset = (): void => {
    if (read_only) {
      return;
    }
    void setSongArrangement(active_song.slug, null);
  };

  return (
    <div className="studio-arrangement-editor" data-testid="arrangement-editor">
      <div className="studio-arrangement-header">
        <span className="studio-section-eyebrow">Arrangement</span>
        {has_custom_arrangement && (
          <Button
            size="sm"
            variant="ghost"
            disabled={read_only}
            data-testid="arrangement-reset"
            onClick={handleReset}
          >
            Reset Order
          </Button>
        )}
      </div>

      <div className="studio-arrangement-chips" data-testid="arrangement-chips">
        {current_order.map((label, idx) => {
          const color = getSectionColorVar(findSectionType(label), section_types);
          return (
            <div
              key={`${label}-${idx}`}
              className="studio-arrangement-chip"
              data-testid={`arrangement-chip-${idx}`}
              draggable={!read_only}
              onDragStart={(event) => {
                setDragIndex(idx);
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', String(idx));
              }}
              onDragOver={(event) => {
                if (drag_index !== null) {
                  event.preventDefault();
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (drag_index !== null && drag_index !== idx) {
                  commitOrder(reorderList(current_order, drag_index, idx));
                }
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
            >
              <span
                className="studio-section-swatch"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              <span className="studio-arrangement-chip-label">{label}</span>
              <div className="studio-arrangement-chip-actions">
                <IconButton
                  size="sm"
                  label={`Move ${label} left`}
                  disabled={read_only || idx === 0}
                  icon={<IconChevronLeft size={12} stroke={2} />}
                  onClick={() => handleMove(idx, -1)}
                />
                <IconButton
                  size="sm"
                  label={`Move ${label} right`}
                  disabled={read_only || idx === current_order.length - 1}
                  icon={<IconChevronRight size={12} stroke={2} />}
                  onClick={() => handleMove(idx, 1)}
                />
                <IconButton
                  size="sm"
                  label={`Remove ${label} from arrangement`}
                  disabled={read_only || current_order.length <= 1}
                  icon={<IconX size={12} stroke={2} />}
                  onClick={() => handleRemove(idx)}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="studio-arrangement-add-row" aria-label="Add section to arrangement">
        {active_song.sections.map((section) => (
          <Button
            key={section.id}
            size="sm"
            variant="secondary"
            disabled={read_only}
            data-testid={`arrangement-add-${section.label}`}
            onClick={() => handleAppend(section.label)}
          >
            {`+ ${section.label}`}
          </Button>
        ))}
      </div>
    </div>
  );
}

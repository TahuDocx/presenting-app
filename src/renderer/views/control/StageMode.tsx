/**
 * renderer/views/control/StageMode -- TopBar Stage Layout Mode designer + Countdown bar matching FigCraft #3368 (`M10`).
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, render/{geometry,stage-helpers,timers}, control/output/settings/history stores)
 * Invariant: Reuses geometry.ts drag/resize/snap math; Save Layout persists stagelayouts/<id>.json and syncs live Stage window one-way.
 */
import IconCopy from '@tabler/icons-react/icons/IconCopy';
import IconPlayerPause from '@tabler/icons-react/icons/IconPlayerPause';
import IconPlayerPlay from '@tabler/icons-react/icons/IconPlayerPlay';
import IconTrash from '@tabler/icons-react/icons/IconTrash';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StageItem, StageItemKind, StageLayout } from '../../../shared/types';
import { useControlStore } from '../../model/stores/control-store';
import { useHistoryStore } from '../../model/stores/history-store';
import { useOutputStore } from '../../model/stores/output-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import {
  alignRect,
  clampRect,
  moveRect,
  resizeRect,
  snapRect
} from '../../render/geometry';
import type { AlignAction, NormalizedRect, ResizeHandle, SnapGuide } from '../../render/geometry';
import { detectLocaleUses12Hour, formatLocaleClock } from '../../render/stage-helpers';
import { formatDurationMs, formatTimerClock } from '../../render/timers';
import { Badge, Button, ContextMenu, NumberInput, Select, TextInput } from '../ui';
import type { ContextMenuEntry, SelectOption } from '../ui';
import './stage-mode.css';

const RESIZE_HANDLES: readonly ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

const STAGE_HISTORY_SCOPE = 'stage-mode';

const PALETTE_ITEMS: Array<{
  kind: StageItemKind;
  title: string;
  defaultLabel: string;
  defaultRect: NormalizedRect;
}> = [
  {
    kind: 'current',
    title: 'Current Slide',
    defaultLabel: 'CURRENT SLIDE',
    defaultRect: { x: 0.025, y: 0.037, w: 0.608, h: 0.563 }
  },
  {
    kind: 'next',
    title: 'Next Slide',
    defaultLabel: 'NEXT SLIDE',
    defaultRect: { x: 0.654, y: 0.037, w: 0.321, h: 0.563 }
  },
  {
    kind: 'clock',
    title: 'Clock (OS Locale)',
    defaultLabel: 'CLOCK',
    defaultRect: { x: 0.025, y: 0.637, w: 0.296, h: 0.193 }
  },
  {
    kind: 'countdown',
    title: 'Countdown Timer',
    defaultLabel: 'COUNTDOWN',
    defaultRect: { x: 0.342, y: 0.637, w: 0.291, h: 0.193 }
  },
  {
    kind: 'message',
    title: 'Speaker Message',
    defaultLabel: 'SPEAKER CUE',
    defaultRect: { x: 0.025, y: 0.863, w: 0.95, h: 0.1 }
  },
  {
    kind: 'timer',
    title: 'Elapsed Timer',
    defaultLabel: 'ELAPSED TIMER',
    defaultRect: { x: 0.654, y: 0.637, w: 0.321, h: 0.193 }
  },
  {
    kind: 'text',
    title: 'Custom Text',
    defaultLabel: 'CUSTOM LABEL',
    defaultRect: { x: 0.35, y: 0.42, w: 0.3, h: 0.14 }
  }
];

const ALIGN_BUTTONS: Array<{ action: AlignAction; label: string }> = [
  { action: 'left', label: 'Left' },
  { action: 'centerH', label: 'Ctr H' },
  { action: 'right', label: 'Right' },
  { action: 'top', label: 'Top' },
  { action: 'centerV', label: 'Ctr V' },
  { action: 'bottom', label: 'Bot' }
];

const QUICK_PRESET_MINUTES = [5, 10, 15] as const;

interface StageDragInteraction {
  mode: 'move' | 'resize';
  handle?: ResizeHandle;
  itemId: string;
  startClientX: number;
  startClientY: number;
  startRect: NormalizedRect;
  startDraft: StageLayout;
  startSelectedId: string | null;
  stageWidthPx: number;
  stageHeightPx: number;
}

function cloneStageLayout(layout: StageLayout): StageLayout {
  return {
    ...layout,
    items: layout.items.map((item) => ({
      ...item,
      ...(item.style ? { style: { ...item.style } } : {})
    }))
  };
}

function kindTitle(kind: StageItemKind): string {
  return PALETTE_ITEMS.find((p) => p.kind === kind)?.title ?? kind;
}

function accentColorForKind(kind: StageItemKind): string {
  switch (kind) {
    case 'current':
      return '#EC9C14';
    case 'next':
      return '#4284EF';
    case 'clock':
      return '#06B6D4';
    case 'countdown':
      return '#F59E0B';
    case 'timer':
      return '#29BE60';
    case 'message':
      return '#A855F7';
    case 'text':
      return '#ACA59A';
  }
}

/**
 * Render TopBar `Stage` Layout Mode (`StageMode.tsx`, FigCraft #3368):
 * Left Stage Item Palette + layout selector, Center snapping drag/resize 16:9 Stage Layout Canvas +
 * live Countdown bar (`05:00` / `10:00` / `15:00` / `Target 10:30 AM` + Start/Reset), and Right Style Inspector.
 */
export function StageMode() {
  const stage_layouts = useControlStore((s) => s.stageLayouts);
  const active_layout_id = useControlStore((s) => s.activeStageLayoutId);
  const timers = useControlStore((s) => s.timers);
  const displays = useControlStore((s) => s.displays);
  const read_only = useControlStore((s) => s.libraryLock.readOnly);
  const selectStageLayout = useControlStore((s) => s.selectStageLayout);
  const createStageLayout = useControlStore((s) => s.createStageLayout);
  const saveStageLayout = useControlStore((s) => s.saveStageLayout);
  const duplicateStageLayout = useControlStore((s) => s.duplicateStageLayout);
  const deleteStageLayout = useControlStore((s) => s.deleteStageLayout);
  const toggleTimerStartPause = useControlStore((s) => s.toggleTimerStartPause);
  const resetTimerById = useControlStore((s) => s.resetTimerById);
  const setTimerDuration = useControlStore((s) => s.setTimerDuration);
  const setTimerTarget = useControlStore((s) => s.setTimerTarget);
  const requestDangerConfirm = useControlStore((s) => s.requestDangerConfirm);

  const live_output = useOutputStore((s) => s.outputState);
  const cross_item_next = useSettingsStore((s) => s.library.crossItemNext);
  const stage_monitor = useSettingsStore((s) => s.machine.stageMonitor);

  const source_layout = useMemo(
    () => stage_layouts.find((l) => l.id === active_layout_id) ?? stage_layouts[0],
    [stage_layouts, active_layout_id]
  );

  const [draft, setDraft] = useState<StageLayout>(() => cloneStageLayout(source_layout));
  const [selected_id, setSelectedId] = useState<string | null>(
    () => source_layout.items[0]?.id ?? null
  );
  const [is_dirty, setIsDirty] = useState(false);
  const [snap_enabled, setSnapEnabled] = useState(true);
  const [active_guides, setActiveGuides] = useState<SnapGuide[]>([]);
  const [now_epoch_ms, setNowEpochMs] = useState<number>(() => Date.now());

  const canvas_ref = useRef<HTMLDivElement | null>(null);
  const drag_ref = useRef<StageDragInteraction | null>(null);
  const draft_ref = useRef<StageLayout>(draft);
  draft_ref.current = draft;
  const selected_id_ref = useRef<string | null>(selected_id);
  selected_id_ref.current = selected_id;

  useEffect(() => {
    setDraft(cloneStageLayout(source_layout));
    setSelectedId(source_layout.items[0]?.id ?? null);
    setIsDirty(false);
    setActiveGuides([]);
    useHistoryStore.getState().clearScope(STAGE_HISTORY_SCOPE);
  }, [source_layout]);

  useEffect(() => {
    const tick = setInterval(() => setNowEpochMs(Date.now()), 1000);
    return () => {
      clearInterval(tick);
      useHistoryStore.getState().clearScope(STAGE_HISTORY_SCOPE);
    };
  }, []);

  const pushStageHistory = (
    label: string,
    before: StageLayout,
    after: StageLayout,
    before_sel: string | null,
    after_sel: string | null
  ): void => {
    const before_copy = cloneStageLayout(before);
    const after_copy = cloneStageLayout(after);
    useHistoryStore.getState().push({
      id: `stage-edit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      scope: STAGE_HISTORY_SCOPE,
      undo: () => {
        setDraft(cloneStageLayout(before_copy));
        setSelectedId(before_sel);
        setIsDirty(true);
      },
      redo: () => {
        setDraft(cloneStageLayout(after_copy));
        setSelectedId(after_sel);
        setIsDirty(true);
      }
    });
  };

  const commitDraftMutation = (
    label: string,
    updater: (prev: StageLayout) => StageLayout,
    next_selected?: string | null
  ): void => {
    const before = cloneStageLayout(draft_ref.current);
    const after = updater(before);
    const prev_sel = selected_id_ref.current;
    const resolved_sel = next_selected !== undefined ? next_selected : prev_sel;
    setDraft(after);
    if (next_selected !== undefined) {
      setSelectedId(next_selected);
    }
    setIsDirty(true);
    pushStageHistory(label, before, after, prev_sel, resolved_sel);
  };

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent): void => {
      const drag = drag_ref.current;
      if (!drag) {
        return;
      }
      const dx = (event.clientX - drag.startClientX) / drag.stageWidthPx;
      const dy = (event.clientY - drag.startClientY) / drag.stageHeightPx;

      const raw_rect =
        drag.mode === 'move'
          ? moveRect(drag.startRect, dx, dy)
          : resizeRect(drag.startRect, drag.handle ?? 'se', dx, dy);

      const siblings = draft_ref.current.items
        .filter((item) => item.id !== drag.itemId)
        .map((item) => ({ x: item.x, y: item.y, w: item.w, h: item.h }));

      const snapped = snapRect(raw_rect, siblings, {
        enabled: snap_enabled && !event.altKey,
        mode: drag.mode,
        handle: drag.handle
      });

      setActiveGuides(snapped.guides);
      setDraft((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === drag.itemId
            ? {
                ...item,
                x: snapped.rect.x,
                y: snapped.rect.y,
                w: snapped.rect.w,
                h: snapped.rect.h
              }
            : item
        )
      }));
      setIsDirty(true);
    };

    const handlePointerUp = (): void => {
      const drag = drag_ref.current;
      if (!drag) {
        return;
      }
      drag_ref.current = null;
      setActiveGuides([]);
      const current_item = draft_ref.current.items.find((i) => i.id === drag.itemId);
      const moved =
        current_item &&
        (current_item.x !== drag.startRect.x ||
          current_item.y !== drag.startRect.y ||
          current_item.w !== drag.startRect.w ||
          current_item.h !== drag.startRect.h);
      if (moved) {
        pushStageHistory(
          drag.mode === 'move' ? 'Move stage item' : 'Resize stage item',
          drag.startDraft,
          draft_ref.current,
          drag.startSelectedId,
          drag.itemId
        );
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [snap_enabled]);

  const beginDrag = (
    event: ReactPointerEvent<HTMLElement>,
    item: StageItem,
    mode: 'move' | 'resize',
    handle?: ResizeHandle
  ): void => {
    if (event.button !== 0 || read_only) {
      return;
    }
    event.stopPropagation();
    setSelectedId(item.id);
    const canvas = canvas_ref.current;
    if (!canvas) {
      return;
    }
    const bounds = canvas.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) {
      return;
    }
    event.preventDefault();
    drag_ref.current = {
      mode,
      handle,
      itemId: item.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startRect: { x: item.x, y: item.y, w: item.w, h: item.h },
      startDraft: cloneStageLayout(draft_ref.current),
      startSelectedId: selected_id_ref.current,
      stageWidthPx: bounds.width,
      stageHeightPx: bounds.height
    };
  };

  const handlePaletteClick = (kind: StageItemKind): void => {
    const existing = draft.items.find((item) => item.kind === kind);
    if (existing && kind !== 'text') {
      setSelectedId(existing.id);
      return;
    }
    if (read_only) {
      return;
    }
    const palette_def = PALETTE_ITEMS.find((p) => p.kind === kind)!;
    const new_id = `stage-${kind}-${Date.now().toString(36).slice(-4)}`;
    const new_item: StageItem = {
      id: new_id,
      kind,
      ...palette_def.defaultRect,
      label: palette_def.defaultLabel,
      ...(kind === 'text' ? { text: 'Stage note' } : {})
    };
    commitDraftMutation(
      `Add ${palette_def.title}`,
      (prev) => ({ ...prev, items: [...prev.items, new_item] }),
      new_id
    );
  };

  const handleUpdateItem = (patch: Partial<StageItem>): void => {
    if (!selected_id || read_only) {
      return;
    }
    commitDraftMutation('Edit stage item', (prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.id !== selected_id) {
          return item;
        }
        const merged = { ...item, ...patch };
        const clamped = clampRect({ x: merged.x, y: merged.y, w: merged.w, h: merged.h });
        return { ...merged, ...clamped };
      })
    }));
  };

  const handleAlignItem = (action: AlignAction): void => {
    if (!selected_id || read_only) {
      return;
    }
    commitDraftMutation('Align stage item', (prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.id !== selected_id) {
          return item;
        }
        const aligned = alignRect({ x: item.x, y: item.y, w: item.w, h: item.h }, action, 0);
        return { ...item, ...aligned };
      })
    }));
  };

  const handleDuplicateItem = (item_id: string): void => {
    if (read_only) {
      return;
    }
    const source = draft_ref.current.items.find((i) => i.id === item_id);
    if (!source) {
      return;
    }
    const new_id = `${source.id}-copy-${Date.now().toString(36).slice(-3)}`;
    const copy: StageItem = {
      ...source,
      id: new_id,
      x: Math.min(Math.max(0, 1 - source.w), source.x + 0.02),
      y: Math.min(Math.max(0, 1 - source.h), source.y + 0.02),
      ...(source.style ? { style: { ...source.style } } : {})
    };
    commitDraftMutation(
      'Duplicate stage item',
      (prev) => ({ ...prev, items: [...prev.items, copy] }),
      new_id
    );
  };

  const handleDeleteItem = (item_id: string): void => {
    if (read_only || draft_ref.current.items.length <= 1) {
      return;
    }
    const remaining = draft_ref.current.items.filter((i) => i.id !== item_id);
    const next_sel = selected_id_ref.current === item_id ? (remaining[0]?.id ?? null) : selected_id_ref.current;
    commitDraftMutation(
      'Remove stage item',
      (prev) => ({ ...prev, items: prev.items.filter((i) => i.id !== item_id) }),
      next_sel
    );
  };

  const handleSaveLayout = async (): Promise<void> => {
    if (read_only) {
      return;
    }
    const saved = await saveStageLayout(draft_ref.current);
    if (saved) {
      setDraft(cloneStageLayout(saved));
      setIsDirty(false);
    }
  };

  const buildItemMenu = (item: StageItem): ContextMenuEntry[] => [
    {
      id: `stage-item-dup-${item.id}`,
      label: 'Duplicate Item',
      icon: <IconCopy size={14} stroke={2} />,
      disabled: read_only,
      onSelect: () => handleDuplicateItem(item.id)
    },
    { type: 'separator', id: `stage-item-sep-${item.id}` },
    {
      id: `stage-item-del-${item.id}`,
      label: 'Remove from Canvas',
      icon: <IconTrash size={14} stroke={2} />,
      danger: true,
      disabled: read_only || draft.items.length <= 1,
      onSelect: () => handleDeleteItem(item.id)
    }
  ];

  const selected_item = draft.items.find((item) => item.id === selected_id) ?? null;
  const layout_options: SelectOption[] = stage_layouts.map((l) => ({ value: l.id, label: l.name }));

  const countdown_timer =
    timers.find((t) => t.kind === 'countdown') ?? timers[0];
  const countdown_to_timer = timers.find((t) => t.kind === 'countdownTo');
  const elapsed_timer = timers.find((t) => t.kind === 'elapsed');
  const clock_timer = timers.find((t) => t.kind === 'clock');

  const cd_formatted = countdown_timer
    ? formatTimerClock(countdown_timer, now_epoch_ms)
    : { text: '00:00', isOverrun: false, isDone: false, isRunning: false, isBlinking: false };
  const elapsed_formatted = elapsed_timer
    ? formatTimerClock(elapsed_timer, now_epoch_ms)
    : { text: '00:00', isOverrun: false, isDone: false, isRunning: false, isBlinking: false };
  const clock_text = formatLocaleClock(new Date(now_epoch_ms), undefined, clock_timer?.clockFormat);
  const uses_12h = detectLocaleUses12Hour();
  const target_display =
    displays.find((d) => d.id === stage_monitor)?.label ?? 'Automatic (next free display)';

  return (
    <div className="studio-edit-mode" data-testid="stage-mode-root">
      {/* Left column: Stage Item Palette (FigCraft #3368) */}
      <aside className="studio-edit-left" aria-label="Stage Item Palette">
        <div className="studio-edit-pane-header">
          <span className="studio-edit-pane-title">Stage Item Palette</span>
          <div className="studio-edit-row">
            <Button
              size="sm"
              variant="secondary"
              disabled={read_only}
              data-testid="stage-layout-new"
              onClick={() => void createStageLayout()}
            >
              + New
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={read_only}
              onClick={() => void duplicateStageLayout(draft.id)}
            >
              Copy
            </Button>
          </div>
        </div>

        <div className="studio-edit-section">
          <Select
            ariaLabel="Active Stage Layout"
            options={layout_options}
            value={draft.id}
            onValueChange={(id) => selectStageLayout(id)}
          />
          <TextInput
            label="Layout Name"
            value={draft.name}
            disabled={read_only}
            onChange={(event) =>
              commitDraftMutation('Rename stage layout', (prev) => ({
                ...prev,
                name: event.target.value
              }))
            }
          />
        </div>

        <div className="studio-edit-layer-list" data-testid="stage-palette-list">
          {PALETTE_ITEMS.map((entry) => {
            const on_canvas = draft.items.find((i) => i.kind === entry.kind);
            const is_selected = Boolean(on_canvas && on_canvas.id === selected_id);
            return (
              <div
                key={entry.kind}
                role="button"
                tabIndex={0}
                className="studio-edit-layer-item"
                data-selected={is_selected}
                data-testid={`stage-palette-${entry.kind}`}
                onClick={() => handlePaletteClick(entry.kind)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    handlePaletteClick(entry.kind);
                  }
                }}
              >
                <div className="studio-edit-layer-copy">
                  <div className="studio-edit-layer-title">{entry.title}</div>
                  <div className="studio-edit-layer-sub">
                    {on_canvas ? 'Active on canvas' : '+ Add to canvas'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="studio-edit-left-actions">
          <Button
            size="sm"
            variant="danger"
            disabled={read_only || stage_layouts.length <= 1}
            data-testid="stage-layout-delete"
            onClick={() => {
              requestDangerConfirm({
                title: 'Delete Stage Layout',
                description: `Do you really want to permanently delete "${draft.name}"?`,
                detail: 'This removes the layout file from stagelayouts/.',
                confirmLabel: 'Delete Layout',
                onConfirm: async () => {
                  await deleteStageLayout(draft.id);
                }
              });
            }}
          >
            Delete Layout
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={read_only || !selected_id || draft.items.length <= 1}
            onClick={() => selected_id && handleDeleteItem(selected_id)}
          >
            Remove Item
          </Button>
        </div>
      </aside>

      {/* Center column: Stage Layout Canvas + Countdown Engine Bar */}
      <div className="studio-edit-center">
        <div className="studio-edit-toolbar">
          <span className="studio-stage-canvas-heading">
            Stage Layout Canvas · <span className="studio-mono">1920×1080</span>
          </span>
          <div className="studio-edit-toolbar-group">
            <Button
              size="sm"
              variant={snap_enabled ? 'primary' : 'secondary'}
              data-testid="stage-toggle-snap"
              onClick={() => setSnapEnabled((prev) => !prev)}
            >
              {snap_enabled ? 'Snap ON' : 'Snap OFF'}
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={read_only}
              data-testid="stage-save-layout"
              onClick={() => void handleSaveLayout()}
            >
              {is_dirty ? 'Save Layout *' : 'Save Layout'}
            </Button>
          </div>
        </div>

        <div className="studio-edit-stage-viewport">
          <div
            ref={canvas_ref}
            className="studio-edit-stage-frame studio-stage-canvas-frame"
            data-testid="stage-layout-canvas"
            onPointerDown={() => setSelectedId(null)}
          >
            {active_guides.map((guide, idx) => (
              <div
                key={`${guide.orientation}-${guide.position}-${idx}`}
                className={
                  guide.orientation === 'vertical'
                    ? 'studio-edit-snap-guide studio-edit-snap-guide--vertical'
                    : 'studio-edit-snap-guide studio-edit-snap-guide--horizontal'
                }
                style={
                  guide.orientation === 'vertical'
                    ? { left: `${guide.position * 100}%` }
                    : { top: `${guide.position * 100}%` }
                }
              />
            ))}

            {draft.items.map((item) => {
              const is_selected = item.id === selected_id;
              const accent = item.borderColor ?? accentColorForKind(item.kind);
              const preview_lines =
                item.kind === 'current'
                  ? live_output.content.lines.length > 0
                    ? live_output.content.lines
                    : ['I once was lost, but now am found', 'Was blind, but now I see']
                  : item.kind === 'next'
                    ? live_output.nextPreview?.lines ?? ['My chains are gone,', 'I’ve been set free']
                    : [];

              return (
                <ContextMenu key={item.id} items={buildItemMenu(item)}>
                  <div
                    className="studio-stage-box"
                    data-selected={String(is_selected)}
                    data-kind={item.kind}
                    data-testid={`stage-box-${item.id}`}
                    style={{
                      left: `${item.x * 100}%`,
                      top: `${item.y * 100}%`,
                      width: `${item.w * 100}%`,
                      height: `${item.h * 100}%`,
                      backgroundColor: item.fill ?? '#14120E',
                      borderColor: is_selected ? 'var(--accent-default)' : accent,
                      borderRadius: `${item.radius ?? 8}px`
                    }}
                    onPointerDown={(event) => beginDrag(event, item, 'move')}
                  >
                    <span className="studio-stage-box-label" style={{ color: accent }}>
                      {item.label ?? kindTitle(item.kind)}
                    </span>

                    <div className="studio-stage-box-body">
                      {item.kind === 'current' || item.kind === 'next' ? (
                        preview_lines.slice(0, 3).map((line, i) => <div key={i}>{line}</div>)
                      ) : item.kind === 'clock' ? (
                        <span className="studio-mono studio-stage-box-clock">{clock_text}</span>
                      ) : item.kind === 'countdown' ? (
                        <span className="studio-mono studio-stage-box-cd">{cd_formatted.text}</span>
                      ) : item.kind === 'timer' ? (
                        <span
                          className={
                            elapsed_formatted.isBlinking
                              ? 'studio-mono studio-stage-box-elapsed timer-alert-blinking'
                              : 'studio-mono studio-stage-box-elapsed'
                          }
                          data-overrun={String(elapsed_formatted.isOverrun)}
                        >
                          {elapsed_formatted.text}
                        </span>
                      ) : item.kind === 'message' ? (
                        <span>{live_output.message?.text ?? 'Speaker cue / message bar'}</span>
                      ) : (
                        <span>{item.text ?? 'Custom Stage Text'}</span>
                      )}
                    </div>

                    {is_selected && !read_only &&
                      RESIZE_HANDLES.map((handle) => (
                        <div
                          key={handle}
                          className={`studio-edit-handle studio-edit-handle--${handle}`}
                          data-testid={`stage-handle-${handle}`}
                          onPointerDown={(event) => beginDrag(event, item, 'resize', handle)}
                        />
                      ))}
                  </div>
                </ContextMenu>
              );
            })}
          </div>
        </div>

        {/* Bottom Countdown Engine Bar (FigCraft #3368) */}
        <div className="studio-stage-countdown-bar" data-testid="stage-countdown-bar">
          <div className="studio-edit-section-title">Countdown</div>
          <div className="studio-stage-countdown-row">
            <div className="studio-stage-countdown-metrics studio-mono">
              <span>{`Duration: ${formatDurationMs(countdown_timer?.durationMs ?? 300_000)}`}</span>
              <span>·</span>
              <span data-testid="stage-countdown-remaining">{`Remaining: ${cd_formatted.text}`}</span>
              <span>·</span>
              <span>
                {countdown_timer?.allowOverrun ? 'End Action: Overrun' : 'End Action: Hold 00:00'}
              </span>
            </div>
            <div className="studio-edit-row">
              <Button
                size="sm"
                variant="primary"
                data-testid="stage-countdown-toggle"
                onClick={() => countdown_timer && toggleTimerStartPause(countdown_timer.id)}
              >
                {countdown_timer?.status === 'running' ? (
                  <IconPlayerPause size={13} stroke={2} />
                ) : (
                  <IconPlayerPlay size={13} stroke={2} />
                )}
                {countdown_timer?.status === 'running' ? 'Pause (Ctrl+F5)' : 'Start (Ctrl+F5)'}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                data-testid="stage-countdown-reset"
                onClick={() => countdown_timer && resetTimerById(countdown_timer.id)}
              >
                Reset
              </Button>
            </div>
          </div>

          <div className="studio-stage-countdown-row studio-stage-countdown-row--presets">
            <div className="studio-edit-row">
              <span className="studio-meta-label">Quick Presets:</span>
              {QUICK_PRESET_MINUTES.map((mins) => (
                <Button
                  key={mins}
                  size="sm"
                  variant="secondary"
                  data-testid={`stage-preset-${mins}m`}
                  onClick={() =>
                    countdown_timer && setTimerDuration(countdown_timer.id, mins * 60_000)
                  }
                >
                  {`${String(mins).padStart(2, '0')}:00`}
                </Button>
              ))}
              {countdown_to_timer && (
                <Button
                  size="sm"
                  variant="secondary"
                  data-testid="stage-preset-target"
                  onClick={() => {
                    setTimerTarget(countdown_to_timer.id, '10:30');
                    toggleTimerStartPause(countdown_to_timer.id);
                  }}
                >
                  Target 10:30 AM
                </Button>
              )}
            </div>
            <span
              className={
                elapsed_formatted.isBlinking
                  ? 'studio-stage-elapsed-readout studio-mono timer-alert-blinking'
                  : 'studio-stage-elapsed-readout studio-mono'
              }
              data-overrun={String(elapsed_formatted.isOverrun)}
            >
              {`Elapsed Timer: ${elapsed_formatted.text} (${elapsed_timer?.status === 'running' ? 'Running' : 'Idle'})`}
            </span>
          </div>
        </div>
      </div>

      {/* Right column: Style Inspector (FigCraft #3368) */}
      <aside className="studio-edit-right" aria-label="Style Inspector">
        <div className="studio-edit-pane-header">
          <span className="studio-edit-pane-title">Style Inspector</span>
          {selected_item && <Badge tone="neutral">{kindTitle(selected_item.kind)}</Badge>}
        </div>

        <div className="studio-edit-inspector-scroll">
          {selected_item ? (
            <>
              <section className="studio-edit-section">
                <div className="studio-edit-section-title">Layout Bounds</div>
                <div className="studio-edit-grid-2">
                  <NumberInput
                    label="X"
                    value={Number(selected_item.x.toFixed(3))}
                    min={0}
                    max={1}
                    step={0.01}
                    disabled={read_only}
                    onChange={(val) => handleUpdateItem({ x: val })}
                  />
                  <NumberInput
                    label="Y"
                    value={Number(selected_item.y.toFixed(3))}
                    min={0}
                    max={1}
                    step={0.01}
                    disabled={read_only}
                    onChange={(val) => handleUpdateItem({ y: val })}
                  />
                  <NumberInput
                    label="W"
                    value={Number(selected_item.w.toFixed(3))}
                    min={0.04}
                    max={1}
                    step={0.01}
                    disabled={read_only}
                    onChange={(val) => handleUpdateItem({ w: val })}
                  />
                  <NumberInput
                    label="H"
                    value={Number(selected_item.h.toFixed(3))}
                    min={0.04}
                    max={1}
                    step={0.01}
                    disabled={read_only}
                    onChange={(val) => handleUpdateItem({ h: val })}
                  />
                </div>
                <div className="studio-edit-align-bar">
                  {ALIGN_BUTTONS.map((btn) => (
                    <Button
                      key={btn.action}
                      size="sm"
                      variant="secondary"
                      disabled={read_only}
                      onClick={() => handleAlignItem(btn.action)}
                    >
                      {btn.label}
                    </Button>
                  ))}
                </div>
              </section>

              <section className="studio-edit-section">
                <div className="studio-edit-section-title">Box &amp; Text Style</div>
                <TextInput
                  label="Header Label"
                  value={selected_item.label ?? ''}
                  disabled={read_only}
                  onChange={(event) => handleUpdateItem({ label: event.target.value })}
                />
                {selected_item.kind === 'text' && (
                  <TextInput
                    label="Custom Text"
                    value={selected_item.text ?? ''}
                    disabled={read_only}
                    onChange={(event) => handleUpdateItem({ text: event.target.value })}
                  />
                )}
                <TextInput
                  label="Card Fill"
                  value={selected_item.fill ?? '#14120E'}
                  disabled={read_only}
                  onChange={(event) =>
                    handleUpdateItem({ fill: event.target.value.trim() || undefined })
                  }
                />
                <TextInput
                  label="Border Color"
                  value={selected_item.borderColor ?? accentColorForKind(selected_item.kind)}
                  disabled={read_only}
                  onChange={(event) =>
                    handleUpdateItem({ borderColor: event.target.value.trim() || undefined })
                  }
                />
                <div className="studio-edit-grid-2">
                  <NumberInput
                    label="Radius (px)"
                    value={selected_item.radius ?? 8}
                    min={0}
                    max={48}
                    step={2}
                    disabled={read_only}
                    onChange={(val) => handleUpdateItem({ radius: val })}
                  />
                  <NumberInput
                    label="Font (pt)"
                    value={selected_item.style?.fontSize ?? 64}
                    min={16}
                    max={140}
                    step={2}
                    disabled={read_only}
                    onChange={(val) =>
                      handleUpdateItem({ style: { ...(selected_item.style ?? {}), fontSize: val } })
                    }
                  />
                </div>
              </section>
            </>
          ) : (
            <section className="studio-edit-section">
              <div className="studio-meta-label">Select an item on the Stage canvas to edit.</div>
            </section>
          )}

          <section className="studio-edit-section">
            <div className="studio-edit-section-title">Stage Behavior</div>
            <div className="studio-stage-behavior-row">
              <span className="studio-meta-label">Clock Format</span>
              <span className="studio-mono">
                {`${clock_timer?.clockFormat === '12h' ? '12h' : clock_timer?.clockFormat === '24h' ? '24h' : uses_12h ? 'Auto · 12h' : 'Auto · 24h'} (${clock_text})`}
              </span>
            </div>
            <div className="studio-stage-behavior-row">
              <span className="studio-meta-label">Cross-Item Next</span>
              <span>{cross_item_next === 'nextItem' ? 'Show Next Item' : 'Show Blank'}</span>
            </div>
            <div className="studio-stage-behavior-row">
              <span className="studio-meta-label">Target Monitor</span>
              <span>{target_display}</span>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}

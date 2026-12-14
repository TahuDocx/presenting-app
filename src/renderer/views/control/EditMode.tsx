/**
 * renderer/views/control/EditMode -- TopBar Edit Mode 16:9 interactive template layout designer.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, render/OutputView, render/geometry, ElementProps, stores)
 * Invariant: Renders the live <OutputView /> stage underneath interactive drag/resize handles so Preview == Output pixel-for-pixel.
 */
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createInitialOutputState } from '../../../shared/types';
import type {
  LayoutElement,
  LayoutElementType,
  OutputState,
  Template,
  TemplateContentType,
  TextStyle
} from '../../../shared/types';
import { useControlStore } from '../../model/stores/control-store';
import { useHistoryStore } from '../../model/stores/history-store';
import { useOutputStore } from '../../model/stores/output-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { OutputView } from '../../render/OutputView';
import {
  alignRect,
  clampRect,
  computeSafeAreaRect,
  moveRect,
  reorderElementZ,
  resizeRect,
  snapRect
} from '../../render/geometry';
import type {
  AlignAction,
  NormalizedRect,
  ResizeHandle,
  SnapGuide,
  ZOrderDirection
} from '../../render/geometry';
import { Badge, Button, ContextMenu, NumberInput, Select, Tabs, TextInput } from '../ui';
import type { ContextMenuEntry, SelectOption, TabItem } from '../ui';
import { ElementProps } from './ElementProps';
import './edit-mode.css';

const RESIZE_HANDLES: readonly ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

const SAMPLE_SLIDE_LINES = [
  'I once was lost, but now am found',
  'Was blind, but now I see'
];

const CONTENT_DEFAULT_ITEMS: Array<{ key: TemplateContentType; label: string }> = [
  { key: 'song', label: 'Song' },
  { key: 'scripture', label: 'Scripture' },
  { key: 'presentation', label: 'Presentation' },
  { key: 'mediaText', label: 'Media' }
];

const EDIT_TARGET_TABS: TabItem[] = [
  { value: 'slide', label: 'Slide' },
  { value: 'template', label: 'Template' }
];

const EDIT_HISTORY_SCOPE = 'edit-mode';

interface DragInteraction {
  mode: 'move' | 'resize';
  handle?: ResizeHandle;
  elementId: string;
  startClientX: number;
  startClientY: number;
  startRect: NormalizedRect;
  startDraft: Template;
  startSelectedId: string | null;
  stageWidthPx: number;
  stageHeightPx: number;
}

function cloneTemplate(tpl: Template): Template {
  return {
    ...tpl,
    tags: tpl.tags ? [...tpl.tags] : undefined,
    transition: { ...tpl.transition },
    elements: tpl.elements.map((el) => ({ ...el, style: { ...el.style } }))
  };
}

function createNewElement(type: LayoutElementType, max_z: number): LayoutElement {
  const id = `el-${type}-${Date.now().toString(36).slice(-4)}`;
  const z = max_z + 1;
  switch (type) {
    case 'text':
      return {
        id,
        type: 'text',
        x: 0.15,
        y: 0.08,
        w: 0.7,
        h: 0.12,
        z,
        text: 'Heading Text',
        style: {
          fontFamily: 'Inter, sans-serif',
          fontSize: 44,
          fontWeight: 700,
          color: '#FFFFFF',
          align: 'center',
          lineHeight: 1.2,
          autoShrink: true,
          minSize: 16
        }
      };
    case 'shape':
      return {
        id,
        type: 'shape',
        x: 0.1,
        y: 0.2,
        w: 0.8,
        h: 0.6,
        z: Math.max(0, z - 1),
        fill: 'rgba(13, 11, 8, 0.65)',
        stroke: 'rgba(255, 255, 255, 0.16)',
        radius: 16,
        style: {}
      };
    case 'copyright':
      return {
        id,
        type: 'copyright',
        x: 0.08,
        y: 0.88,
        w: 0.84,
        h: 0.08,
        z,
        text: 'CCLI Song #22025 · Public Domain',
        style: {
          fontFamily: 'Inter, sans-serif',
          fontSize: 22,
          fontWeight: 500,
          color: 'rgba(255, 255, 255, 0.72)',
          align: 'left',
          lineHeight: 1.2,
          autoShrink: true,
          minSize: 12
        }
      };
    case 'timer':
      return {
        id,
        type: 'timer',
        x: 0.74,
        y: 0.06,
        w: 0.2,
        h: 0.1,
        z,
        style: {
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 44,
          fontWeight: 700,
          color: '#F2BB2D',
          align: 'right',
          lineHeight: 1.1
        }
      };
    default:
      return {
        id,
        type: 'content',
        x: 0.08,
        y: 0.14,
        w: 0.84,
        h: 0.72,
        z,
        style: {
          fontFamily: 'Inter, sans-serif',
          fontSize: 64,
          fontWeight: 600,
          color: '#FFFFFF',
          align: 'center',
          lineHeight: 1.25,
          autoShrink: true,
          minSize: 16
        }
      };
  }
}

function layerDisplayName(el: LayoutElement): string {
  switch (el.type) {
    case 'content':
      return 'Lyric Content';
    case 'text':
      return el.text?.trim() ? el.text.trim().slice(0, 22) : 'Text Box';
    case 'shape':
      return 'Backdrop Shape';
    case 'copyright':
      return 'Copyright Footer';
    case 'timer':
      return 'Timer';
    case 'image':
      return 'Image';
    case 'media':
      return 'Media';
  }
}

function formatSnapGuideLabel(guide: SnapGuide): string {
  switch (guide.kind) {
    case 'center':
      return 'CENTER';
    case 'quarter':
      return `${Math.round(guide.position * 100)}%`;
    case 'edge':
      return guide.position === 0 ? 'EDGE 0%' : 'EDGE 100%';
    case 'safe-area':
      return 'SAFE';
    case 'element':
      return 'ALIGN';
  }
}

/**
 * Render TopBar `Edit` mode with Left Template/Layers panel, Center interactive 16:9 `<OutputView />`
 * canvas (drag-move, 8-handle resize, snapping guides, title-safe guide), and Right `ElementProps`.
 */
export function EditMode() {
  const templates = useControlStore((s) => s.templates);
  const editing_template_id = useControlStore((s) => s.editingTemplateId);
  const setEditingTemplateId = useControlStore((s) => s.setEditingTemplateId);
  const setEditModeTarget = useControlStore((s) => s.setEditModeTarget);
  const createTemplate = useControlStore((s) => s.createTemplate);
  const saveTemplate = useControlStore((s) => s.saveTemplate);
  const duplicateTemplate = useControlStore((s) => s.duplicateTemplate);
  const applyTemplateToLive = useControlStore((s) => s.applyTemplateToLive);
  const setDefaultTemplate = useControlStore((s) => s.setDefaultTemplate);
  const setSafeAreaPct = useControlStore((s) => s.setSafeAreaPct);

  const live_output = useOutputStore((s) => s.outputState);
  const safe_area_pct = useSettingsStore((s) => s.machine.safeAreaPct);
  const auto_shrink_min_pt = useSettingsStore((s) => s.library.autoShrinkMinPt);
  const default_templates = useSettingsStore((s) => s.library.defaultTemplates);

  const source_template = useMemo(
    () => templates.find((t) => t.id === editing_template_id) ?? templates[0],
    [templates, editing_template_id]
  );

  const [draft, setDraft] = useState<Template>(() => cloneTemplate(source_template));
  const [selected_id, setSelectedId] = useState<string | null>(
    () => source_template.elements[0]?.id ?? null
  );
  const [is_dirty, setIsDirty] = useState(false);
  const [snap_enabled, setSnapEnabled] = useState(true);
  const [show_safe_area, setShowSafeArea] = useState(false);
  const [active_guides, setActiveGuides] = useState<SnapGuide[]>([]);

  const overlay_ref = useRef<HTMLDivElement | null>(null);
  const content_stage_ref = useRef<HTMLDivElement | null>(null);
  const drag_ref = useRef<DragInteraction | null>(null);
  const latest_draft_ref = useRef<Template>(draft);
  latest_draft_ref.current = draft;

  // Sync draft when switching to a different template in the store and clear scoped undo history.
  useEffect(() => {
    setDraft(cloneTemplate(source_template));
    setSelectedId(source_template.elements[0]?.id ?? null);
    setIsDirty(false);
    setActiveGuides([]);
    useHistoryStore.getState().clearScope(EDIT_HISTORY_SCOPE);
  }, [source_template]);

  useEffect(() => {
    return () => {
      useHistoryStore.getState().clearScope(EDIT_HISTORY_SCOPE);
    };
  }, []);

  const template_options: SelectOption[] = useMemo(
    () => templates.map((t) => ({ value: t.id, label: t.name })),
    [templates]
  );

  const sorted_layers_top_down = useMemo(
    () => [...draft.elements].sort((a, b) => b.z - a.z),
    [draft.elements]
  );

  const selected_element = useMemo(
    () => draft.elements.find((el) => el.id === selected_id) ?? null,
    [draft.elements, selected_id]
  );

  const preview_output_state: OutputState = useMemo(() => {
    const sample_lines =
      live_output.content.lines.length > 0 ? live_output.content.lines : SAMPLE_SLIDE_LINES;
    return {
      ...createInitialOutputState('slide', null, null, null, safe_area_pct),
      background: live_output.background,
      template: { ...draft, transition: { type: 'none', durationMs: 0 } },
      content: {
        id: 'edit-preview',
        lines: sample_lines,
        copyright: live_output.content.copyright ?? 'CCLI Song #22025 · Public Domain',
        reference: live_output.content.reference
      }
    };
  }, [draft, live_output.background, live_output.content, safe_area_pct]);

  const pushEditHistory = (
    label: string,
    before_draft: Template,
    after_draft: Template,
    before_selected: string | null,
    after_selected: string | null
  ): void => {
    const prev_snap = cloneTemplate(before_draft);
    const next_snap = cloneTemplate(after_draft);
    useHistoryStore.getState().push({
      id: `edit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      scope: EDIT_HISTORY_SCOPE,
      undo: () => {
        setDraft(cloneTemplate(prev_snap));
        setSelectedId(before_selected);
        setIsDirty(true);
      },
      redo: () => {
        setDraft(cloneTemplate(next_snap));
        setSelectedId(after_selected);
        setIsDirty(true);
      }
    });
  };

  const commitDraftMutation = (
    label: string,
    updater: (prev: Template) => Template,
    next_selected_id?: string | null
  ): void => {
    const before_draft = cloneTemplate(latest_draft_ref.current);
    const after_draft = updater(before_draft);
    const before_selected = selected_id;
    const after_selected = next_selected_id !== undefined ? next_selected_id : before_selected;
    setDraft(after_draft);
    if (next_selected_id !== undefined) {
      setSelectedId(next_selected_id);
    }
    setIsDirty(true);
    pushEditHistory(label, before_draft, after_draft, before_selected, after_selected);
  };

  const updateDraft = (updater: (prev: Template) => Template): void => {
    setDraft((prev) => updater(prev));
    setIsDirty(true);
  };

  const updateSelectedElement = (patch: Partial<LayoutElement>): void => {
    if (!selected_id) {
      return;
    }
    commitDraftMutation('Edit element', (prev) => ({
      ...prev,
      elements: prev.elements.map((el) => {
        if (el.id !== selected_id) {
          return el;
        }
        const next_rect = clampRect({
          x: patch.x ?? el.x,
          y: patch.y ?? el.y,
          w: patch.w ?? el.w,
          h: patch.h ?? el.h
        });
        return { ...el, ...patch, ...next_rect };
      })
    }));
  };

  const updateSelectedStyle = (patch: Partial<TextStyle>): void => {
    if (!selected_id) {
      return;
    }
    commitDraftMutation('Edit style', (prev) => ({
      ...prev,
      elements: prev.elements.map((el) =>
        el.id === selected_id ? { ...el, style: { ...el.style, ...patch } } : el
      )
    }));
  };

  const handleAlignElement = (action: AlignAction): void => {
    if (!selected_element) {
      return;
    }
    const aligned = alignRect(
      {
        x: selected_element.x,
        y: selected_element.y,
        w: selected_element.w,
        h: selected_element.h
      },
      action,
      safe_area_pct
    );
    updateSelectedElement(aligned);
  };

  const handleAddElement = (type: LayoutElementType): void => {
    const max_z = draft.elements.reduce((acc, el) => Math.max(acc, el.z), 0);
    const created = createNewElement(type, max_z);
    commitDraftMutation(
      `Add ${type}`,
      (prev) => ({ ...prev, elements: [...prev.elements, created] }),
      created.id
    );
  };

  const handleDuplicateLayer = (element_id: string): void => {
    const source = draft.elements.find((el) => el.id === element_id);
    if (!source) {
      return;
    }
    const max_z = draft.elements.reduce((acc, el) => Math.max(acc, el.z), 0);
    const shifted = moveRect(
      { x: source.x, y: source.y, w: source.w, h: source.h },
      0.02,
      0.02
    );
    const copy: LayoutElement = {
      ...source,
      ...shifted,
      id: `${source.id}-copy-${Date.now().toString(36).slice(-3)}`,
      z: max_z + 1,
      style: { ...source.style }
    };
    commitDraftMutation(
      'Duplicate layer',
      (prev) => ({ ...prev, elements: [...prev.elements, copy] }),
      copy.id
    );
  };

  const handleDeleteLayer = (element_id: string): void => {
    if (draft.elements.length <= 1) {
      return;
    }
    const next_elements = draft.elements.filter((el) => el.id !== element_id);
    const next_sel = selected_id === element_id ? (next_elements[0]?.id ?? null) : selected_id;
    commitDraftMutation(
      'Delete layer',
      (prev) => ({ ...prev, elements: prev.elements.filter((el) => el.id !== element_id) }),
      next_sel
    );
  };

  const handleReorderLayer = (element_id: string, direction: ZOrderDirection): void => {
    commitDraftMutation('Reorder layer', (prev) => ({
      ...prev,
      elements: reorderElementZ(prev.elements, element_id, direction)
    }));
  };

  const handleSave = async (): Promise<void> => {
    const saved = await saveTemplate(draft);
    if (saved) {
      setDraft(cloneTemplate(saved));
      setIsDirty(false);
    }
  };

  const handleApplyLive = async (): Promise<void> => {
    if (is_dirty) {
      const saved = await saveTemplate(draft);
      if (saved) {
        applyTemplateToLive(saved.id);
        setIsDirty(false);
      }
      return;
    }
    applyTemplateToLive(draft.id);
  };

  // Pointer drag-move and 8-handle resize over the 16:9 canvas overlay.
  const startDrag = (
    event: ReactPointerEvent<HTMLDivElement>,
    element: LayoutElement,
    mode: 'move' | 'resize',
    handle?: ResizeHandle
  ): void => {
    if (event.button !== 0) {
      return;
    }
    event.stopPropagation();
    setSelectedId(element.id);
    const stage_el = content_stage_ref.current ?? overlay_ref.current;
    if (!stage_el) {
      return;
    }
    const bounds = stage_el.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) {
      return;
    }
    drag_ref.current = {
      mode,
      handle,
      elementId: element.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startRect: { x: element.x, y: element.y, w: element.w, h: element.h },
      startDraft: cloneTemplate(latest_draft_ref.current),
      startSelectedId: selected_id,
      stageWidthPx: bounds.width,
      stageHeightPx: bounds.height
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const drag = drag_ref.current;
    if (!drag) {
      return;
    }
    const dx = (event.clientX - drag.startClientX) / drag.stageWidthPx;
    const dy = (event.clientY - drag.startClientY) / drag.stageHeightPx;
    const raw_rect =
      drag.mode === 'resize' && drag.handle
        ? resizeRect(drag.startRect, drag.handle, dx, dy)
        : moveRect(drag.startRect, dx, dy);

    const siblings: NormalizedRect[] = draft.elements
      .filter((el) => el.id !== drag.elementId)
      .map((el) => ({ x: el.x, y: el.y, w: el.w, h: el.h }));

    const snapped = snapRect(raw_rect, siblings, {
      enabled: snap_enabled && !event.altKey,
      safeAreaPct: safe_area_pct > 0 ? safe_area_pct : show_safe_area ? 5 : 0,
      mode: drag.mode,
      handle: drag.handle
    });
    setActiveGuides(snapped.guides);
    updateDraft((prev) => ({
      ...prev,
      elements: prev.elements.map((el) =>
        el.id === drag.elementId ? { ...el, ...snapped.rect } : el
      )
    }));
  };

  const endDrag = (): void => {
    const drag = drag_ref.current;
    if (!drag) {
      return;
    }
    drag_ref.current = null;
    setActiveGuides([]);

    // Coalesce an entire drag or resize gesture into a single Undo/Redo command.
    const current_draft = latest_draft_ref.current;
    const ended_el = current_draft.elements.find((el) => el.id === drag.elementId);
    if (
      ended_el &&
      (ended_el.x !== drag.startRect.x ||
        ended_el.y !== drag.startRect.y ||
        ended_el.w !== drag.startRect.w ||
        ended_el.h !== drag.startRect.h)
    ) {
      pushEditHistory(
        drag.mode === 'resize' ? 'Resize layer' : 'Move layer',
        drag.startDraft,
        current_draft,
        drag.startSelectedId,
        drag.elementId
      );
    }
  };

  const safe_guide_pct = safe_area_pct > 0 ? safe_area_pct : 5;
  const safe_guide_rect = computeSafeAreaRect(safe_guide_pct);
  const content_inset = computeSafeAreaRect(safe_area_pct);

  const buildLayerMenu = (el: LayoutElement): ContextMenuEntry[] => [
    {
      id: `layer-up-${el.id}`,
      label: 'Bring Forward',
      onSelect: () => handleReorderLayer(el.id, 'up')
    },
    {
      id: `layer-down-${el.id}`,
      label: 'Send Backward',
      onSelect: () => handleReorderLayer(el.id, 'down')
    },
    {
      id: `layer-front-${el.id}`,
      label: 'Bring to Front',
      onSelect: () => handleReorderLayer(el.id, 'front')
    },
    {
      id: `layer-back-${el.id}`,
      label: 'Send to Back',
      onSelect: () => handleReorderLayer(el.id, 'back')
    },
    { type: 'separator', id: `layer-sep-${el.id}` },
    {
      id: `layer-dup-${el.id}`,
      label: 'Duplicate Layer',
      onSelect: () => handleDuplicateLayer(el.id)
    },
    {
      id: `layer-del-${el.id}`,
      label: 'Delete Layer',
      danger: true,
      disabled: draft.elements.length <= 1,
      onSelect: () => handleDeleteLayer(el.id)
    }
  ];

  return (
    <div className="studio-edit-mode" data-testid="edit-mode-root">
      {/* Left column: Target Switch + Template Picker + Layers */}
      <aside className="studio-edit-left" aria-label="Template Layers">
        <div className="studio-edit-mode-switch">
          <Tabs
            items={EDIT_TARGET_TABS}
            value="template"
            onValueChange={(val) => setEditModeTarget(val as 'slide' | 'template')}
            ariaLabel="Edit Target"
          />
        </div>
        <div className="studio-edit-pane-header">
          <span className="studio-edit-pane-title">Template</span>
          <div className="studio-edit-row">
            <Button
              size="sm"
              variant="secondary"
              data-testid="edit-new-template"
              onClick={() => {
                void createTemplate();
              }}
            >
              + New
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void duplicateTemplate(draft.id);
              }}
            >
              Copy
            </Button>
          </div>
        </div>

        <div className="studio-edit-section">
          <Select
            ariaLabel="Active Template"
            options={template_options}
            value={draft.id}
            onValueChange={(id) => setEditingTemplateId(id)}
          />
          <TextInput
            label="Template Name"
            value={draft.name}
            onChange={(event) =>
              commitDraftMutation('Rename template', (prev) => ({
                ...prev,
                name: event.target.value
              }))
            }
          />
          <div className="studio-edit-section-title">Default For</div>
          <div className="studio-template-badges">
            {CONTENT_DEFAULT_ITEMS.map((item) => {
              const is_default = default_templates[item.key] === draft.id;
              return (
                <Button
                  key={item.key}
                  size="sm"
                  variant={is_default ? 'primary' : 'secondary'}
                  onClick={() => {
                    void setDefaultTemplate(item.key, draft.id);
                  }}
                >
                  {item.label}
                </Button>
              );
            })}
          </div>
        </div>

        <div className="studio-edit-pane-header">
          <span className="studio-edit-pane-title">Layers ({draft.elements.length})</span>
        </div>

        <div className="studio-edit-layer-list" data-testid="edit-layer-list">
          {sorted_layers_top_down.map((el) => {
            const is_selected = el.id === selected_id;
            return (
              <ContextMenu key={el.id} items={buildLayerMenu(el)}>
                <div
                  className="studio-edit-layer-item"
                  data-testid={`edit-layer-${el.id}`}
                  data-selected={String(is_selected)}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedId(el.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedId(el.id);
                    }
                  }}
                >
                  <div>
                    <div className="studio-edit-layer-title">{layerDisplayName(el)}</div>
                    <div className="studio-edit-layer-sub">
                      z: {el.z} · {el.type}
                    </div>
                  </div>
                  {is_selected && <Badge tone="neutral">Selected</Badge>}
                </div>
              </ContextMenu>
            );
          })}
        </div>

        <div className="studio-edit-left-actions">
          <Button
            size="sm"
            variant="secondary"
            disabled={!selected_id}
            onClick={() => selected_id && handleReorderLayer(selected_id, 'up')}
          >
            Bring Up
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!selected_id}
            onClick={() => selected_id && handleReorderLayer(selected_id, 'down')}
          >
            Send Down
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!selected_id}
            onClick={() => selected_id && handleDuplicateLayer(selected_id)}
          >
            Duplicate
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={!selected_id || draft.elements.length <= 1}
            onClick={() => selected_id && handleDeleteLayer(selected_id)}
          >
            Delete
          </Button>
        </div>
      </aside>

      {/* Center column: Element toolbar + 16:9 interactive stage */}
      <section className="studio-edit-center" aria-label="Template Canvas">
        <div className="studio-edit-toolbar">
          <div className="studio-edit-toolbar-group">
            <Button size="sm" variant="secondary" onClick={() => handleAddElement('text')}>
              + Text
            </Button>
            <Button size="sm" variant="secondary" onClick={() => handleAddElement('shape')}>
              + Shape
            </Button>
            <Button size="sm" variant="secondary" onClick={() => handleAddElement('copyright')}>
              + Copyright
            </Button>
            <Button size="sm" variant="secondary" onClick={() => handleAddElement('timer')}>
              + Timer
            </Button>
          </div>

          <div className="studio-edit-toolbar-group">
            <Button
              size="sm"
              variant={snap_enabled ? 'primary' : 'secondary'}
              onClick={() => setSnapEnabled((prev) => !prev)}
            >
              {snap_enabled ? 'Snap ON' : 'Snap OFF'}
            </Button>
            <Button
              size="sm"
              variant={show_safe_area ? 'primary' : 'secondary'}
              onClick={() => setShowSafeArea((prev) => !prev)}
            >
              Safe Area
            </Button>
            <NumberInput
              className="studio-edit-safe-input"
              label="Safe %"
              value={safe_area_pct}
              min={0}
              max={15}
              step={1}
              onChange={(val) => {
                void setSafeAreaPct(val);
              }}
            />
            <span className="studio-mono studio-meta-label">1920×1080</span>
          </div>
        </div>

        <div className="studio-edit-stage-viewport">
          <div className="studio-edit-stage-frame" data-testid="edit-stage-frame">
            <OutputView state={preview_output_state} muteMedia />

            <div
              ref={overlay_ref}
              className="studio-edit-canvas-overlay"
              data-testid="edit-canvas-overlay"
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            >
              {show_safe_area && (
                <div
                  className="studio-edit-safe-guide"
                  data-testid="edit-safe-area-guide"
                  data-safe-area-pct={String(safe_area_pct)}
                  style={{
                    left: `${safe_guide_rect.x * 100}%`,
                    top: `${safe_guide_rect.y * 100}%`,
                    width: `${safe_guide_rect.w * 100}%`,
                    height: `${safe_guide_rect.h * 100}%`
                  }}
                >
                  <span className="studio-edit-safe-guide-tag">
                    {safe_area_pct > 0
                      ? `Title Safe ${safe_area_pct}%`
                      : 'Title Safe 5% ref (0% active)'}
                  </span>
                </div>
              )}

              {/* Element interactive boxes & snap guides aligned to the exact same title-safe coordinate space as OutputView */}
              <div
                ref={content_stage_ref}
                style={{
                  position: 'absolute',
                  left: `${content_inset.x * 100}%`,
                  top: `${content_inset.y * 100}%`,
                  width: `${content_inset.w * 100}%`,
                  height: `${content_inset.h * 100}%`
                }}
              >
                {active_guides.map((guide, idx) => (
                  <div
                    key={`${guide.orientation}-${guide.position}-${idx}`}
                    data-testid={`snap-guide-${guide.orientation}`}
                    className={`studio-edit-snap-guide studio-edit-snap-guide--${guide.orientation}`}
                    style={
                      guide.orientation === 'vertical'
                        ? { left: `${guide.position * 100}%` }
                        : { top: `${guide.position * 100}%` }
                    }
                  >
                    <span className="studio-edit-snap-tag">{formatSnapGuideLabel(guide)}</span>
                  </div>
                ))}

                {draft.elements.map((el) => {
                  const is_selected = el.id === selected_id;
                  return (
                    <div
                      key={el.id}
                      className="studio-edit-box"
                      data-testid={`edit-element-box-${el.id}`}
                      data-selected={String(is_selected)}
                      style={{
                        left: `${el.x * 100}%`,
                        top: `${el.y * 100}%`,
                        width: `${el.w * 100}%`,
                        height: `${el.h * 100}%`,
                        zIndex: is_selected ? 20 : el.z
                      }}
                      onPointerDown={(event) => startDrag(event, el, 'move')}
                    >
                      {is_selected &&
                        RESIZE_HANDLES.map((handle) => (
                          <div
                            key={handle}
                            data-testid={`resize-handle-${handle}`}
                            className={`studio-edit-handle studio-edit-handle--${handle}`}
                            onPointerDown={(event) => startDrag(event, el, 'resize', handle)}
                          />
                        ))}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Right column: Element Inspector */}
      <ElementProps
        element={selected_element}
        template={draft}
        isLiveTemplate={live_output.template.id === draft.id}
        isDirty={is_dirty}
        autoShrinkMinPt={auto_shrink_min_pt}
        onChangeElement={updateSelectedElement}
        onChangeStyle={updateSelectedStyle}
        onAlignElement={handleAlignElement}
        onChangeTemplate={(patch) =>
          commitDraftMutation('Edit template', (prev) => ({ ...prev, ...patch }))
        }
        onSave={() => {
          void handleSave();
        }}
        onApplyLive={() => {
          void handleApplyLive();
        }}
      />
    </div>
  );
}

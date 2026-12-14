/**
 * renderer/views/control/SlideEditor -- TopBar Edit Mode Rich Slide Editor (M23, FigCraft #3140) for per-slide Presentation overrides.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, render/{OutputView,geometry,slide-elements}, ElementProps, stores)
 * Invariant: Edits persist to presentation.json only; live Audience Output stays untouched until the operator re-selects the slide.
 */
import IconBox from '@tabler/icons-react/icons/IconBox';
import IconClock from '@tabler/icons-react/icons/IconClock';
import IconCopy from '@tabler/icons-react/icons/IconCopy';
import IconCopyright from '@tabler/icons-react/icons/IconCopyright';
import IconEye from '@tabler/icons-react/icons/IconEye';
import IconEyeOff from '@tabler/icons-react/icons/IconEyeOff';
import IconLetterT from '@tabler/icons-react/icons/IconLetterT';
import IconLock from '@tabler/icons-react/icons/IconLock';
import IconLockOpen from '@tabler/icons-react/icons/IconLockOpen';
import IconMovie from '@tabler/icons-react/icons/IconMovie';
import IconPhoto from '@tabler/icons-react/icons/IconPhoto';
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import IconPresentation from '@tabler/icons-react/icons/IconPresentation';
import IconRefresh from '@tabler/icons-react/icons/IconRefresh';
import IconSparkles from '@tabler/icons-react/icons/IconSparkles';
import IconTrash from '@tabler/icons-react/icons/IconTrash';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createInitialOutputState, extractSlideBackground } from '../../../shared/types';
import type {
  EditModeTarget,
  LayoutElement,
  LayoutElementType,
  OutputState,
  Slide,
  Template,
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
import { buildFlatDeckSlides } from '../../render/group-colors';
import {
  addSlideToPresentation,
  cloneLayoutElements,
  createSlideElement,
  deleteSlideFromPresentation,
  duplicateSlideElement,
  duplicateSlideInPresentation,
  hasSlideElementOverride,
  resolveSlideElements,
  toggleElementLock,
  toggleElementVisibility
} from '../../render/slide-elements';
import { Badge, Button, ContextMenu, IconButton, NumberInput, Tabs } from '../ui';
import type { ContextMenuEntry, TabItem } from '../ui';
import { ElementProps } from './ElementProps';
import './edit-mode.css';

const RESIZE_HANDLES: readonly ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

const EDIT_TARGET_TABS: TabItem[] = [
  { value: 'slide', label: 'Slide' },
  { value: 'template', label: 'Template' }
];

const ADD_ELEMENT_OPTIONS: Array<{ type: LayoutElementType; label: string }> = [
  { type: 'text', label: 'Text Box' },
  { type: 'shape', label: 'Shape' },
  { type: 'image', label: 'Image' },
  { type: 'media', label: 'Video / Media' },
  { type: 'timer', label: 'Timer' },
  { type: 'copyright', label: 'Copyright' },
  { type: 'content', label: 'Slide Content' }
];

const SLIDE_HISTORY_SCOPE = 'slide-editor';

interface SlideDraftSnapshot {
  elements: LayoutElement[];
  lines: string[];
  hasOverride: boolean;
}

interface SlideDragInteraction {
  mode: 'move' | 'resize';
  handle?: ResizeHandle;
  elementId: string;
  startClientX: number;
  startClientY: number;
  startRect: NormalizedRect;
  startSnapshot: SlideDraftSnapshot;
  startSelectedId: string | null;
  stageWidthPx: number;
  stageHeightPx: number;
}

function cloneSnapshot(snapshot: SlideDraftSnapshot): SlideDraftSnapshot {
  return {
    elements: cloneLayoutElements(snapshot.elements),
    lines: [...snapshot.lines],
    hasOverride: snapshot.hasOverride
  };
}

function renderLayerIcon(type: LayoutElementType): ReactNode {
  switch (type) {
    case 'content':
      return <IconLetterT size={14} stroke={2} />;
    case 'text':
      return <IconSparkles size={14} stroke={2} />;
    case 'shape':
      return <IconBox size={14} stroke={2} />;
    case 'image':
      return <IconPhoto size={14} stroke={2} />;
    case 'media':
      return <IconMovie size={14} stroke={2} />;
    case 'timer':
      return <IconClock size={14} stroke={2} />;
    case 'copyright':
      return <IconCopyright size={14} stroke={2} />;
  }
}

function layerDisplayName(el: LayoutElement): string {
  switch (el.type) {
    case 'content':
      return 'Slide Content';
    case 'text':
      return el.text?.trim() ? el.text.trim().slice(0, 22) : 'Text Box';
    case 'shape':
      return 'Backdrop Shape';
    case 'copyright':
      return 'Copyright';
    case 'timer':
      return 'Timer';
    case 'image':
      return el.isBackground ? 'Background Image' : 'Image';
    case 'media':
      return el.isBackground ? 'Background Media' : 'Media';
  }
}

function layerSubtitle(el: LayoutElement, is_selected: boolean): string {
  const parts = [`z: ${el.z}`];
  if (el.hidden) {
    parts.push('Hidden');
  } else if (el.locked) {
    parts.push('Locked');
  } else if (is_selected) {
    parts.push('Selected');
  } else if (el.type === 'shape') {
    parts.push('Rect');
  } else if (el.type === 'copyright') {
    parts.push('Footer');
  } else if (el.isBackground) {
    parts.push('Background');
  } else {
    parts.push(el.type[0].toUpperCase() + el.type.slice(1));
  }
  return parts.join(' · ');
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

function buildThumbnailOutput(slide: Slide, template: Template, safe_area_pct: number): OutputState {
  const slide_content = {
    id: slide.id,
    lines: slide.lines,
    ...(slide.elements ? { elements: slide.elements } : {}),
    ...(slide.background ? { background: slide.background } : {})
  };
  const slide_bg = extractSlideBackground(slide_content, template);
  return {
    ...createInitialOutputState('slide', null, null, null, safe_area_pct),
    background: slide_bg,
    backgroundSource: slide_bg ? 'slide' : null,
    template: { ...template, transition: { type: 'none', durationMs: 0 } },
    content: slide_content
  };
}

/**
 * Render TopBar `Edit` mode's Rich Slide Editor (`SlideEditor.tsx`, FigCraft #3140):
 * Left Slide Layers + Per-Slide Override panel, Center interactive 16:9 `<OutputView />` stage +
 * bottom Slide Filmstrip, and Right `ElementProps` inspector with `"Applies to output on re-select"`.
 */
export function SlideEditor() {
  const active_deck = useControlStore((s) => s.activeDeck);
  const active_song = useControlStore((s) => s.activeSong);
  const active_presentation = useControlStore((s) => s.activePresentation);
  const presentations = useControlStore((s) => s.presentations);
  const templates = useControlStore((s) => s.templates);
  const media_items = useControlStore((s) => s.mediaItems);
  const read_only = useControlStore((s) => s.libraryLock.readOnly);
  const editing_slide_id = useControlStore((s) => s.editingSlideId);
  const setEditModeTarget = useControlStore((s) => s.setEditModeTarget);
  const setEditingSlideId = useControlStore((s) => s.setEditingSlideId);
  const savePresentationSlideOverride = useControlStore((s) => s.savePresentationSlideOverride);
  const savePresentationSections = useControlStore((s) => s.savePresentationSections);
  const openSlideEditor = useControlStore((s) => s.openSlideEditor);
  const openNewPresentationModal = useControlStore((s) => s.openNewPresentationModal);
  const convertSongToPresentation = useControlStore((s) => s.convertSongToPresentation);
  const setSafeAreaPct = useControlStore((s) => s.setSafeAreaPct);
  const requestDangerConfirm = useControlStore((s) => s.requestDangerConfirm);

  const live_output = useOutputStore((s) => s.outputState);
  const safe_area_pct = useSettingsStore((s) => s.machine.safeAreaPct);
  const auto_shrink_min_pt = useSettingsStore((s) => s.library.autoShrinkMinPt);
  const default_pres_template_id = useSettingsStore((s) => s.library.defaultTemplates.presentation);

  const deck_template = useMemo<Template>(() => {
    const preferred_id = active_presentation?.defaultTemplate ?? default_pres_template_id;
    return templates.find((t) => t.id === preferred_id) ?? templates[0] ?? live_output.template;
  }, [active_presentation?.defaultTemplate, default_pres_template_id, templates, live_output.template]);

  const flat_slides = useMemo(
    () => (active_deck?.kind === 'presentation' ? buildFlatDeckSlides(active_deck) : []),
    [active_deck]
  );

  const active_flat = useMemo(() => {
    if (flat_slides.length === 0) {
      return null;
    }
    return flat_slides.find((item) => item.slide.id === editing_slide_id) ?? flat_slides[0];
  }, [flat_slides, editing_slide_id]);

  const active_slide = active_flat?.slide ?? null;

  const [snapshot, setSnapshot] = useState<SlideDraftSnapshot>(() => ({
    elements: resolveSlideElements(active_slide, deck_template),
    lines: active_slide ? [...active_slide.lines] : [],
    hasOverride: hasSlideElementOverride(active_slide)
  }));
  const [selected_id, setSelectedId] = useState<string | null>(
    () => snapshot.elements[0]?.id ?? null
  );
  const [is_dirty, setIsDirty] = useState(false);
  const [snap_enabled, setSnapEnabled] = useState(true);
  const [show_safe_area, setShowSafeArea] = useState(false);
  const [active_guides, setActiveGuides] = useState<SnapGuide[]>([]);
  const [add_menu_open, setAddMenuOpen] = useState(false);

  const overlay_ref = useRef<HTMLDivElement | null>(null);
  const drag_ref = useRef<SlideDragInteraction | null>(null);
  const snapshot_ref = useRef<SlideDraftSnapshot>(snapshot);
  snapshot_ref.current = snapshot;
  const selected_id_ref = useRef<string | null>(selected_id);
  selected_id_ref.current = selected_id;

  const active_slide_key = active_presentation && active_slide
    ? `${active_presentation.slug}:${active_slide.id}`
    : null;

  // Reset local editor buffer + slide-editor undo scope whenever switching presentations or slides.
  useEffect(() => {
    const next_elements = resolveSlideElements(active_slide, deck_template);
    setSnapshot({
      elements: next_elements,
      lines: active_slide ? [...active_slide.lines] : [],
      hasOverride: hasSlideElementOverride(active_slide)
    });
    setSelectedId(next_elements[0]?.id ?? null);
    setIsDirty(false);
    setActiveGuides([]);
    setAddMenuOpen(false);
    useHistoryStore.getState().clearScope(SLIDE_HISTORY_SCOPE);
  }, [active_slide_key, deck_template.id]);

  useEffect(() => {
    return () => {
      useHistoryStore.getState().clearScope(SLIDE_HISTORY_SCOPE);
    };
  }, []);

  const pushSlideHistory = (
    label: string,
    before: SlideDraftSnapshot,
    after: SlideDraftSnapshot,
    before_selected: string | null,
    after_selected: string | null
  ): void => {
    const before_copy = cloneSnapshot(before);
    const after_copy = cloneSnapshot(after);
    useHistoryStore.getState().push({
      id: `slide-edit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      scope: SLIDE_HISTORY_SCOPE,
      undo: () => {
        setSnapshot(cloneSnapshot(before_copy));
        setSelectedId(before_selected);
        setIsDirty(true);
      },
      redo: () => {
        setSnapshot(cloneSnapshot(after_copy));
        setSelectedId(after_selected);
        setIsDirty(true);
      }
    });
  };

  const commitMutation = (
    label: string,
    updater: (prev: SlideDraftSnapshot) => SlideDraftSnapshot,
    next_selected?: string | null
  ): void => {
    const before = cloneSnapshot(snapshot_ref.current);
    const after = updater(before);
    const prev_sel = selected_id_ref.current;
    const resolved_sel = next_selected !== undefined ? next_selected : prev_sel;
    setSnapshot(after);
    if (next_selected !== undefined) {
      setSelectedId(next_selected);
    }
    setIsDirty(true);
    pushSlideHistory(label, before, after, prev_sel, resolved_sel);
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

      const siblings = snapshot_ref.current.elements
        .filter((el) => el.id !== drag.elementId && el.hidden !== true)
        .map((el) => ({ x: el.x, y: el.y, w: el.w, h: el.h }));

      const snapped = snapRect(raw_rect, siblings, {
        enabled: snap_enabled && !event.altKey,
        safeAreaPct: safe_area_pct,
        mode: drag.mode,
        handle: drag.handle
      });

      setActiveGuides(snapped.guides);
      setSnapshot((prev) => ({
        ...prev,
        hasOverride: true,
        elements: prev.elements.map((el) =>
          el.id === drag.elementId
            ? {
                ...el,
                x: snapped.rect.x,
                y: snapped.rect.y,
                w: snapped.rect.w,
                h: snapped.rect.h
              }
            : el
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

      const current_el = snapshot_ref.current.elements.find((el) => el.id === drag.elementId);
      const moved =
        current_el &&
        (current_el.x !== drag.startRect.x ||
          current_el.y !== drag.startRect.y ||
          current_el.w !== drag.startRect.w ||
          current_el.h !== drag.startRect.h);
      if (moved) {
        pushSlideHistory(
          drag.mode === 'move' ? 'Move slide layer' : 'Resize slide layer',
          drag.startSnapshot,
          snapshot_ref.current,
          drag.startSelectedId,
          drag.elementId
        );
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [snap_enabled, safe_area_pct]);

  const preview_output_state = useMemo<OutputState>(() => {
    const content = {
      id: active_slide?.id ?? 'slide-editor-preview',
      lines: snapshot.lines,
      elements: snapshot.elements,
      ...(active_slide?.background ? { background: active_slide.background } : {})
    };
    const slide_bg = extractSlideBackground(content, deck_template);
    return {
      ...createInitialOutputState('slide', null, null, null, safe_area_pct),
      background: slide_bg ?? live_output.background,
      backgroundSource: slide_bg ? 'slide' : live_output.backgroundSource,
      emptyBackground: live_output.emptyBackground,
      template: { ...deck_template, transition: { type: 'none', durationMs: 0 } },
      content,
      timers: live_output.timers
    };
  }, [
    active_slide?.id,
    active_slide?.background,
    snapshot.lines,
    snapshot.elements,
    deck_template,
    safe_area_pct,
    live_output.background,
    live_output.backgroundSource,
    live_output.emptyBackground,
    live_output.timers
  ]);

  const handleTargetTabChange = (next_value: string): void => {
    setEditModeTarget(next_value as EditModeTarget);
  };

  // Guard: Songs stay template-driven from lyrics.txt; Presentations unlock Rich Slide Editor.
  if (!active_presentation || active_deck?.kind !== 'presentation' || !active_slide || !active_flat) {
    return (
      <div className="studio-edit-mode" data-testid="slide-editor-root">
        <aside className="studio-edit-left" aria-label="Slide Layers">
          <div className="studio-edit-mode-switch">
            <Tabs
              items={EDIT_TARGET_TABS}
              value="slide"
              onValueChange={handleTargetTabChange}
              ariaLabel="Edit Target"
            />
          </div>
          <div className="studio-edit-pane-header">
            <span className="studio-edit-pane-title">Slide Layers</span>
          </div>
          <div className="studio-edit-section">
            <div className="studio-meta-label">
              Open a Presentation deck to edit per-slide elements and overrides.
            </div>
          </div>
        </aside>

        <div className="studio-edit-center">
          <div className="studio-edit-guard" data-testid="slide-editor-guard">
            <div className="studio-edit-guard-card">
              <IconPresentation size={28} stroke={1.75} />
              <h2 className="studio-edit-guard-title">
                {active_song
                  ? `"${active_song.title}" is template-driven`
                  : 'No Presentation selected'}
              </h2>
              <p className="studio-edit-guard-copy">
                {active_song
                  ? 'Songs stay linked to lyrics.txt and use shared Templates. Convert this song to a Presentation to unlock per-slide shapes, images, and custom layouts.'
                  : 'Create a Presentation or select one from the Presentations library to design custom per-slide layouts.'}
              </p>
              <div className="studio-edit-guard-actions">
                {active_song ? (
                  <Button
                    variant="primary"
                    size="md"
                    disabled={read_only}
                    data-testid="slide-editor-convert-song"
                    onClick={() => {
                      void convertSongToPresentation(active_song.slug).then((created) => {
                        if (created) {
                          void openSlideEditor({ presentationSlug: created.slug });
                        }
                      });
                    }}
                  >
                    Convert to Presentation…
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="md"
                    disabled={read_only}
                    data-testid="slide-editor-new-presentation"
                    onClick={openNewPresentationModal}
                  >
                    + New Presentation
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="md"
                  data-testid="slide-editor-switch-template"
                  onClick={() => setEditModeTarget('template')}
                >
                  Edit Template Instead
                </Button>
              </div>

              {presentations.length > 0 && (
                <div className="studio-edit-guard-list">
                  <div className="studio-edit-section-title">Open Existing Presentation</div>
                  <div className="studio-edit-guard-chips">
                    {presentations
                      .filter((deck) => !deck.corrupt)
                      .slice(0, 6)
                      .map((deck) => (
                        <Button
                          key={deck.slug}
                          size="sm"
                          variant="secondary"
                          onClick={() => void openSlideEditor({ presentationSlug: deck.slug })}
                        >
                          {deck.title}
                        </Button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="studio-edit-right" aria-label="Element Inspector">
          <div className="studio-edit-pane-header">
            <span className="studio-edit-pane-title">Element Inspector</span>
          </div>
          <div className="studio-edit-section">
            <div className="studio-meta-label">
              Select a Presentation slide to inspect position, typography, and fills.
            </div>
          </div>
        </aside>
      </div>
    );
  }

  const selected_element = snapshot.elements.find((el) => el.id === selected_id) ?? null;
  const layers_top_first = [...snapshot.elements].sort((a, b) => b.z - a.z);
  const safe_rect = computeSafeAreaRect(safe_area_pct);

  const beginDrag = (
    event: ReactPointerEvent<HTMLElement>,
    element: LayoutElement,
    mode: 'move' | 'resize',
    handle?: ResizeHandle
  ): void => {
    if (event.button !== 0) {
      return;
    }
    event.stopPropagation();
    setSelectedId(element.id);
    if (element.locked || read_only) {
      return;
    }
    const overlay = overlay_ref.current;
    if (!overlay) {
      return;
    }
    const bounds = overlay.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) {
      return;
    }
    event.preventDefault();
    drag_ref.current = {
      mode,
      handle,
      elementId: element.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startRect: { x: element.x, y: element.y, w: element.w, h: element.h },
      startSnapshot: cloneSnapshot(snapshot_ref.current),
      startSelectedId: selected_id_ref.current,
      stageWidthPx: bounds.width,
      stageHeightPx: bounds.height
    };
  };

  const handleAddElement = (type: LayoutElementType): void => {
    if (read_only) {
      return;
    }
    const first_matching_media =
      type === 'image'
        ? media_items.find((item) => item.kind === 'image' && !item.missingOnDisk)
        : type === 'media'
          ? media_items.find((item) => item.kind === 'video' && !item.missingOnDisk)
          : undefined;
    const created = createSlideElement(type, snapshot_ref.current.elements, {
      src: first_matching_media?.mediaUrl
    });
    setAddMenuOpen(false);
    commitMutation(
      `Add ${type} layer`,
      (prev) => ({
        ...prev,
        hasOverride: true,
        elements: [...prev.elements, created]
      }),
      created.id
    );
  };

  const handleUpdateElement = (patch: Partial<LayoutElement>): void => {
    if (!selected_id || read_only) {
      return;
    }
    commitMutation('Edit layer properties', (prev) => ({
      ...prev,
      hasOverride: true,
      elements: prev.elements.map((el) => {
        if (el.id !== selected_id) {
          return el;
        }
        const merged = { ...el, ...patch };
        const clamped = clampRect({ x: merged.x, y: merged.y, w: merged.w, h: merged.h });
        return { ...merged, ...clamped };
      })
    }));
  };

  const handleUpdateStyle = (patch: Partial<TextStyle>): void => {
    if (!selected_id || read_only) {
      return;
    }
    commitMutation('Edit layer typography', (prev) => ({
      ...prev,
      hasOverride: true,
      elements: prev.elements.map((el) =>
        el.id === selected_id ? { ...el, style: { ...el.style, ...patch } } : el
      )
    }));
  };

  const handleAlignElement = (action: AlignAction): void => {
    if (!selected_id || read_only) {
      return;
    }
    const target = snapshot_ref.current.elements.find((el) => el.id === selected_id);
    if (!target || target.locked) {
      return;
    }
    commitMutation('Align layer', (prev) => ({
      ...prev,
      hasOverride: true,
      elements: prev.elements.map((el) => {
        if (el.id !== selected_id) {
          return el;
        }
        const aligned = alignRect({ x: el.x, y: el.y, w: el.w, h: el.h }, action, safe_area_pct);
        return { ...el, ...aligned };
      })
    }));
  };

  const handleReorderLayer = (element_id: string, direction: ZOrderDirection): void => {
    if (read_only) {
      return;
    }
    commitMutation('Reorder layer', (prev) => ({
      ...prev,
      hasOverride: true,
      elements: reorderElementZ(prev.elements, element_id, direction)
    }));
  };

  const handleDuplicateLayer = (element_id: string): void => {
    if (read_only) {
      return;
    }
    const result = duplicateSlideElement(snapshot_ref.current.elements, element_id);
    if (!result.duplicatedId) {
      return;
    }
    commitMutation(
      'Duplicate layer',
      (prev) => ({
        ...prev,
        hasOverride: true,
        elements: result.elements
      }),
      result.duplicatedId
    );
  };

  const handleToggleLock = (element_id: string): void => {
    if (read_only) {
      return;
    }
    commitMutation('Toggle layer lock', (prev) => ({
      ...prev,
      hasOverride: true,
      elements: toggleElementLock(prev.elements, element_id)
    }));
  };

  const handleToggleVisibility = (element_id: string): void => {
    if (read_only) {
      return;
    }
    commitMutation('Toggle layer visibility', (prev) => ({
      ...prev,
      hasOverride: true,
      elements: toggleElementVisibility(prev.elements, element_id)
    }));
  };

  const handleDeleteLayer = (element_id: string): void => {
    if (read_only || snapshot_ref.current.elements.length <= 1) {
      return;
    }
    const remaining = snapshot_ref.current.elements.filter((el) => el.id !== element_id);
    const next_selected =
      selected_id_ref.current === element_id ? (remaining[0]?.id ?? null) : selected_id_ref.current;
    commitMutation(
      'Delete layer',
      (prev) => ({
        ...prev,
        hasOverride: true,
        elements: prev.elements.filter((el) => el.id !== element_id)
      }),
      next_selected
    );
  };

  const handleChangeSlideLines = (lines: string[]): void => {
    if (read_only) {
      return;
    }
    commitMutation('Edit slide text', (prev) => ({
      ...prev,
      lines
    }));
  };

  const handleSaveSlideOverride = async (): Promise<void> => {
    if (read_only) {
      return;
    }
    const saved = await savePresentationSlideOverride(active_presentation.slug, active_slide.id, {
      elements: snapshot_ref.current.hasOverride ? snapshot_ref.current.elements : null,
      lines: snapshot_ref.current.lines
    });
    if (saved) {
      setIsDirty(false);
    }
  };

  const handleResetSlideToTemplate = async (target_slide_id = active_slide.id): Promise<void> => {
    if (read_only) {
      return;
    }
    if (target_slide_id === active_slide.id) {
      const before = cloneSnapshot(snapshot_ref.current);
      const reset_elements = cloneLayoutElements(deck_template.elements);
      const after: SlideDraftSnapshot = {
        elements: reset_elements,
        lines: [...before.lines],
        hasOverride: false
      };
      const prev_sel = selected_id_ref.current;
      const next_sel = reset_elements[0]?.id ?? null;
      setSnapshot(after);
      setSelectedId(next_sel);
      pushSlideHistory('Reset slide to template', before, after, prev_sel, next_sel);
    }
    const saved = await savePresentationSlideOverride(active_presentation.slug, target_slide_id, {
      elements: null
    });
    if (saved && target_slide_id === active_slide.id) {
      setIsDirty(false);
    }
  };

  const handleAddPresentationSlide = async (): Promise<void> => {
    if (read_only) {
      return;
    }
    const result = addSlideToPresentation(active_presentation, active_slide.id);
    const saved = await savePresentationSections(
      active_presentation.slug,
      result.presentation.sections
    );
    if (saved) {
      setEditingSlideId(result.newSlideId);
    }
  };

  const handleDuplicatePresentationSlide = async (target_slide_id: string): Promise<void> => {
    if (read_only) {
      return;
    }
    const result = duplicateSlideInPresentation(active_presentation, target_slide_id);
    if (!result.duplicatedSlideId) {
      return;
    }
    const saved = await savePresentationSections(
      active_presentation.slug,
      result.presentation.sections
    );
    if (saved) {
      setEditingSlideId(result.duplicatedSlideId);
    }
  };

  const handleDeletePresentationSlide = async (target_slide_id: string): Promise<void> => {
    if (read_only || flat_slides.length <= 1) {
      return;
    }
    const result = deleteSlideFromPresentation(active_presentation, target_slide_id);
    const saved = await savePresentationSections(
      active_presentation.slug,
      result.presentation.sections
    );
    if (saved && result.nextSlideId) {
      setEditingSlideId(result.nextSlideId);
    }
  };

  const requestResetSlideToTemplate = (target_slide_id = active_slide.id): void => {
    if (read_only) {
      return;
    }
    const target_flat = flat_slides.find((item) => item.slide.id === target_slide_id);
    const slide_num = target_flat ? target_flat.flatIndex + 1 : active_flat.flatIndex + 1;
    requestDangerConfirm({
      title: 'Reset Slide to Template',
      description: `Do you really want to reset Slide ${slide_num} back to "${deck_template.name}"?`,
      detail:
        'All custom layers, shapes, images, and geometry overrides on this slide will be cleared.',
      confirmLabel: 'Reset Slide',
      onConfirm: () => handleResetSlideToTemplate(target_slide_id)
    });
  };

  const requestDeletePresentationSlide = (target_slide_id: string): void => {
    if (read_only || flat_slides.length <= 1) {
      return;
    }
    const target_flat = flat_slides.find((item) => item.slide.id === target_slide_id);
    const slide_num = target_flat ? target_flat.flatIndex + 1 : active_flat.flatIndex + 1;
    requestDangerConfirm({
      title: 'Delete Slide',
      description: `Do you really want to permanently delete Slide ${slide_num} from "${active_presentation.title}"?`,
      detail: 'This saves the updated presentation to disk and removes any custom layout on this slide.',
      confirmLabel: 'Delete Slide',
      onConfirm: () => handleDeletePresentationSlide(target_slide_id)
    });
  };

  const buildLayerMenu = (el: LayoutElement): ContextMenuEntry[] => [
    {
      id: `slide-layer-front-${el.id}`,
      label: 'Bring to Front',
      disabled: read_only,
      onSelect: () => handleReorderLayer(el.id, 'front')
    },
    {
      id: `slide-layer-up-${el.id}`,
      label: 'Bring Forward',
      disabled: read_only,
      onSelect: () => handleReorderLayer(el.id, 'up')
    },
    {
      id: `slide-layer-down-${el.id}`,
      label: 'Send Backward',
      disabled: read_only,
      onSelect: () => handleReorderLayer(el.id, 'down')
    },
    {
      id: `slide-layer-back-${el.id}`,
      label: 'Send to Back',
      disabled: read_only,
      onSelect: () => handleReorderLayer(el.id, 'back')
    },
    { type: 'separator', id: `slide-layer-sep-1-${el.id}` },
    {
      id: `slide-layer-dup-${el.id}`,
      label: 'Duplicate',
      icon: <IconCopy size={14} stroke={2} />,
      disabled: read_only,
      onSelect: () => handleDuplicateLayer(el.id)
    },
    {
      id: `slide-layer-lock-${el.id}`,
      label: el.locked ? 'Unlock' : 'Lock',
      icon: el.locked ? <IconLockOpen size={14} stroke={2} /> : <IconLock size={14} stroke={2} />,
      disabled: read_only,
      onSelect: () => handleToggleLock(el.id)
    },
    {
      id: `slide-layer-hide-${el.id}`,
      label: el.hidden ? 'Show Layer' : 'Hide Layer',
      icon: el.hidden ? <IconEye size={14} stroke={2} /> : <IconEyeOff size={14} stroke={2} />,
      disabled: read_only,
      onSelect: () => handleToggleVisibility(el.id)
    },
    { type: 'separator', id: `slide-layer-sep-2-${el.id}` },
    {
      id: `slide-layer-del-${el.id}`,
      label: 'Delete',
      icon: <IconTrash size={14} stroke={2} />,
      danger: true,
      disabled: read_only || snapshot.elements.length <= 1,
      onSelect: () => handleDeleteLayer(el.id)
    }
  ];

  const buildFilmstripMenu = (slide: Slide): ContextMenuEntry[] => [
    {
      id: `filmstrip-dup-${slide.id}`,
      label: 'Duplicate Slide',
      icon: <IconCopy size={14} stroke={2} />,
      disabled: read_only,
      onSelect: () => void handleDuplicatePresentationSlide(slide.id)
    },
    {
      id: `filmstrip-reset-${slide.id}`,
      label: 'Reset Slide to Template',
      icon: <IconRefresh size={14} stroke={2} />,
      disabled: read_only || !hasSlideElementOverride(slide),
      onSelect: () => requestResetSlideToTemplate(slide.id)
    },
    { type: 'separator', id: `filmstrip-sep-${slide.id}` },
    {
      id: `filmstrip-del-${slide.id}`,
      label: 'Delete Slide',
      icon: <IconTrash size={14} stroke={2} />,
      danger: true,
      disabled: read_only || flat_slides.length <= 1,
      onSelect: () => requestDeletePresentationSlide(slide.id)
    }
  ];

  const slide_position_label = `Slide ${active_flat.flatIndex + 1} / ${flat_slides.length} · 1920×1080`;

  return (
    <div className="studio-edit-mode" data-testid="slide-editor-root">
      {/* Left column: Target Switch + Slide Layers + Per-Slide Override */}
      <aside className="studio-edit-left" aria-label="Slide Layers">
        <div className="studio-edit-mode-switch">
          <Tabs
            items={EDIT_TARGET_TABS}
            value="slide"
            onValueChange={handleTargetTabChange}
            ariaLabel="Edit Target"
          />
        </div>

        <div className="studio-edit-pane-header">
          <span className="studio-edit-pane-title">Slide Layers</span>
          <div className="studio-edit-add-anchor">
            <Button
              size="sm"
              variant="primary"
              disabled={read_only}
              data-testid="slide-add-element-btn"
              onClick={() => setAddMenuOpen((prev) => !prev)}
            >
              + Element ▾
            </Button>
            {add_menu_open && (
              <div
                className="studio-edit-add-popover"
                role="menu"
                data-testid="slide-add-element-menu"
              >
                {ADD_ELEMENT_OPTIONS.map((opt) => (
                  <Button
                    key={opt.type}
                    size="sm"
                    variant="ghost"
                    className="studio-edit-add-popover-item"
                    onClick={() => handleAddElement(opt.type)}
                  >
                    {renderLayerIcon(opt.type)}
                    <span>{opt.label}</span>
                  </Button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="studio-edit-layer-list" data-testid="slide-editor-layers">
          {layers_top_first.map((el) => {
            const is_selected = el.id === selected_id;
            return (
              <ContextMenu key={el.id} items={buildLayerMenu(el)}>
                <div
                  role="button"
                  tabIndex={0}
                  className="studio-edit-layer-item"
                  data-selected={is_selected}
                  data-locked={Boolean(el.locked)}
                  data-hidden={Boolean(el.hidden)}
                  data-testid={`slide-layer-${el.id}`}
                  onClick={() => setSelectedId(el.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedId(el.id);
                    }
                  }}
                >
                  <div className="studio-edit-layer-lead">
                    <span className="studio-edit-layer-icon" aria-hidden="true">
                      {renderLayerIcon(el.type)}
                    </span>
                    <div className="studio-edit-layer-copy">
                      <div className="studio-edit-layer-title">{layerDisplayName(el)}</div>
                      <div className="studio-edit-layer-sub">
                        {layerSubtitle(el, is_selected)}
                      </div>
                    </div>
                  </div>
                  <div
                    className="studio-edit-layer-controls"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <IconButton
                      size="sm"
                      variant="ghost"
                      label={el.hidden ? `Show ${layerDisplayName(el)}` : `Hide ${layerDisplayName(el)}`}
                      icon={el.hidden ? <IconEyeOff size={14} stroke={2} /> : <IconEye size={14} stroke={2} />}
                      disabled={read_only}
                      data-testid={`slide-layer-vis-${el.id}`}
                      onClick={() => handleToggleVisibility(el.id)}
                    />
                    <IconButton
                      size="sm"
                      variant="ghost"
                      label={el.locked ? `Unlock ${layerDisplayName(el)}` : `Lock ${layerDisplayName(el)}`}
                      icon={
                        el.locked ? (
                          <IconLock size={14} stroke={2} />
                        ) : (
                          <IconLockOpen size={14} stroke={2} />
                        )
                      }
                      disabled={read_only}
                      data-testid={`slide-layer-lock-${el.id}`}
                      onClick={() => handleToggleLock(el.id)}
                    />
                  </div>
                </div>
              </ContextMenu>
            );
          })}
        </div>

        <div className="studio-edit-left-actions studio-edit-left-actions--3">
          <Button
            size="sm"
            variant="secondary"
            disabled={!selected_id || read_only}
            onClick={() => selected_id && handleReorderLayer(selected_id, 'up')}
          >
            Bring Up
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!selected_id || read_only}
            onClick={() => selected_id && handleReorderLayer(selected_id, 'down')}
          >
            Send Down
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!selected_id || read_only}
            onClick={() => selected_id && handleDuplicateLayer(selected_id)}
          >
            Duplicate
          </Button>
        </div>

        <div className="studio-edit-override-card" data-testid="slide-override-card">
          <div className="studio-edit-section-title">Per-Slide Override</div>
          <p className="studio-edit-override-copy">
            {snapshot.hasOverride
              ? `Slide ${active_flat.flatIndex + 1} overrides ${deck_template.name} (${snapshot.elements.length} layers).`
              : `Slide ${active_flat.flatIndex + 1} inherits ${deck_template.name}.`}
          </p>
          <Button
            size="sm"
            variant="secondary"
            disabled={read_only || (!snapshot.hasOverride && !hasSlideElementOverride(active_slide))}
            data-testid="slide-editor-reset"
            onClick={() => requestResetSlideToTemplate(active_slide.id)}
          >
            Reset Slide to Template
          </Button>
        </div>
      </aside>

      {/* Center column: Add Toolbar + 16:9 Stage Canvas + Bottom Slide Filmstrip */}
      <div className="studio-edit-center">
        <div className="studio-edit-toolbar">
          <div className="studio-edit-toolbar-group">
            <Button
              size="sm"
              variant="secondary"
              disabled={read_only}
              data-testid="slide-add-text"
              onClick={() => handleAddElement('text')}
            >
              + Text
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={read_only}
              data-testid="slide-add-shape"
              onClick={() => handleAddElement('shape')}
            >
              + Shape
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={read_only}
              data-testid="slide-add-image"
              onClick={() => handleAddElement('image')}
            >
              + Image
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={read_only}
              data-testid="slide-add-media"
              onClick={() => handleAddElement('media')}
            >
              + Media
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={read_only}
              data-testid="slide-add-timer"
              onClick={() => handleAddElement('timer')}
            >
              + Timer
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={read_only}
              data-testid="slide-add-copyright"
              onClick={() => handleAddElement('copyright')}
            >
              + Copyright
            </Button>
          </div>

          <div className="studio-edit-toolbar-group">
            <Button
              size="sm"
              variant={snap_enabled ? 'primary' : 'secondary'}
              data-testid="slide-toggle-snap"
              onClick={() => setSnapEnabled((prev) => !prev)}
            >
              {snap_enabled ? 'Snap ON' : 'Snap OFF'}
            </Button>
            <Button
              size="sm"
              variant={show_safe_area ? 'primary' : 'secondary'}
              data-testid="slide-toggle-safe-area"
              onClick={() => setShowSafeArea((prev) => !prev)}
            >
              Safe Area
            </Button>
            {show_safe_area && (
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
            )}
            <span className="studio-mono studio-edit-counter" data-testid="slide-editor-counter">
              {slide_position_label}
            </span>
          </div>
        </div>

        <div className="studio-edit-stage-viewport">
          <div className="studio-edit-stage-frame studio-edit-stage-frame--with-strip">
            <OutputView state={preview_output_state} muteMedia />

            <div
              ref={overlay_ref}
              className="studio-edit-canvas-overlay"
              data-testid="slide-canvas-overlay"
              onPointerDown={() => setSelectedId(null)}
            >
              {show_safe_area && (
                <div
                  className="studio-edit-safe-guide"
                  data-testid="slide-safe-area-guide"
                  style={{
                    left: `${safe_rect.x * 100}%`,
                    top: `${safe_rect.y * 100}%`,
                    width: `${safe_rect.w * 100}%`,
                    height: `${safe_rect.h * 100}%`
                  }}
                >
                  <span className="studio-edit-safe-guide-tag">
                    {`Title Safe (${safe_area_pct}%)`}
                  </span>
                </div>
              )}

              {active_guides.map((guide, idx) => (
                <div
                  key={`${guide.orientation}-${guide.position}-${idx}`}
                  className={
                    guide.orientation === 'vertical'
                      ? 'studio-edit-snap-guide studio-edit-snap-guide--vertical'
                      : 'studio-edit-snap-guide studio-edit-snap-guide--horizontal'
                  }
                  data-testid="slide-snap-guide"
                  style={
                    guide.orientation === 'vertical'
                      ? { left: `${guide.position * 100}%` }
                      : { top: `${guide.position * 100}%` }
                  }
                >
                  <span className="studio-edit-snap-tag">{formatSnapGuideLabel(guide)}</span>
                </div>
              ))}

              {snapshot.elements
                .filter((el) => el.hidden !== true)
                .map((el) => {
                  const is_selected = el.id === selected_id;
                  const is_locked = Boolean(el.locked);
                  const needs_src =
                    (el.type === 'image' || el.type === 'media') && !el.src;
                  return (
                    <ContextMenu key={el.id} items={buildLayerMenu(el)}>
                      <div
                        className="studio-edit-box"
                        data-selected={is_selected}
                        data-locked={is_locked}
                        data-testid={`slide-box-${el.id}`}
                        style={{
                          left: `${el.x * 100}%`,
                          top: `${el.y * 100}%`,
                          width: `${el.w * 100}%`,
                          height: `${el.h * 100}%`
                        }}
                        onPointerDown={(event) => beginDrag(event, el, 'move')}
                      >
                        {needs_src && (
                          <div className="studio-edit-box-placeholder">
                            {el.type === 'image'
                              ? 'Pick image in Inspector'
                              : 'Pick media in Inspector'}
                          </div>
                        )}
                        {is_selected && !is_locked && !read_only &&
                          RESIZE_HANDLES.map((handle) => (
                            <div
                              key={handle}
                              className={`studio-edit-handle studio-edit-handle--${handle}`}
                              data-testid={`slide-handle-${handle}`}
                              onPointerDown={(event) => beginDrag(event, el, 'resize', handle)}
                            />
                          ))}
                      </div>
                    </ContextMenu>
                  );
                })}
            </div>
          </div>
        </div>

        {/* Bottom Slide Filmstrip (FigCraft #3140) */}
        <div
          className="studio-edit-filmstrip"
          role="listbox"
          aria-label={`${active_presentation.title} slides`}
          data-testid="slide-editor-filmstrip"
        >
          {flat_slides.map((flat) => {
            const is_current = flat.slide.id === active_slide.id;
            const is_overridden = is_current
              ? snapshot.hasOverride
              : hasSlideElementOverride(flat.slide);
            const thumb_slide: Slide = is_current
              ? {
                  ...flat.slide,
                  lines: snapshot.lines,
                  ...(snapshot.hasOverride ? { elements: snapshot.elements } : { elements: undefined })
                }
              : flat.slide;
            return (
              <ContextMenu key={flat.slide.id} items={buildFilmstripMenu(flat.slide)}>
                <div
                  role="option"
                  aria-selected={is_current}
                  tabIndex={0}
                  className="studio-edit-filmstrip-item"
                  data-selected={is_current}
                  data-overridden={is_overridden}
                  data-testid={`slide-filmstrip-${flat.slide.id}`}
                  onClick={() => setEditingSlideId(flat.slide.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setEditingSlideId(flat.slide.id);
                    }
                  }}
                >
                  <div className="studio-edit-filmstrip-thumb">
                    <OutputView
                      state={buildThumbnailOutput(thumb_slide, deck_template, safe_area_pct)}
                      isThumbnail
                    />
                  </div>
                  <div className="studio-edit-filmstrip-meta">
                    <span className="studio-mono">{String(flat.flatIndex + 1).padStart(2, '0')}</span>
                    {is_overridden && (
                      <Badge tone="accent" className="studio-edit-filmstrip-ovr">
                        OVR
                      </Badge>
                    )}
                  </div>
                </div>
              </ContextMenu>
            );
          })}
          <Button
            size="sm"
            variant="secondary"
            className="studio-edit-filmstrip-add"
            disabled={read_only}
            data-testid="slide-filmstrip-add"
            onClick={() => void handleAddPresentationSlide()}
          >
            <IconPlus size={14} stroke={2} />
            Slide
          </Button>
        </div>
      </div>

      {/* Right column: Element Inspector */}
      <ElementProps
        mode="slide"
        element={selected_element}
        template={deck_template}
        isDirty={is_dirty}
        readOnly={read_only}
        autoShrinkMinPt={auto_shrink_min_pt}
        slideLines={snapshot.lines}
        mediaItems={media_items}
        onChangeElement={handleUpdateElement}
        onChangeStyle={handleUpdateStyle}
        onAlignElement={handleAlignElement}
        onChangeSlideLines={handleChangeSlideLines}
        onSave={() => void handleSaveSlideOverride()}
      />
    </div>
  );
}

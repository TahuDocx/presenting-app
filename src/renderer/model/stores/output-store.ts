/**
 * renderer/model/stores/output-store -- Authoritative OutputState Zustand store for Control window.
 * Layer: renderer/model/stores  Rank: 3  (imports shared/* only; never imports control-store)
 * Invariant: Every live mutation increments rev and broadcasts OutputState one-way via window.presenter.
 */
import { create } from 'zustand';
import type { PresenterBridge } from '../../../shared/ipc';
import type {
  BackgroundPriority,
  BackgroundSpec,
  ClearLayerTarget,
  InitialOutputMode,
  OutputDeckArrangement,
  OutputDeckSection,
  OutputState,
  SlideContent,
  StageLayout,
  Template,
  TimerState
} from '../../../shared/types';
import { createInitialOutputState, extractSlideBackground } from '../../../shared/types';

export interface PresentSlideOptions {
  releaseClear?: boolean;
  template?: Template;
  nextItemTitle?: string;
  deckSections?: OutputDeckSection[];
  deckArrangement?: OutputDeckArrangement | null;
}

export interface OutputStoreState {
  outputState: OutputState;
  setOutput: (patch: Partial<Omit<OutputState, 'rev'>>) => void;
  toggleClearHold: () => void;
  toggleScreenOverride: (target: 'black' | 'logo') => void;
  setScreenOverride: (target: 'program' | 'black' | 'logo') => void;
  presentSlide: (
    content: SlideContent,
    next_preview?: SlideContent,
    options?: PresentSlideOptions
  ) => void;
  setBackground: (background: BackgroundSpec | null, options?: PresentSlideOptions) => void;
  setEmptyBackground: (empty_background: BackgroundSpec | null) => void;
  setLogoMedia: (logo_media: BackgroundSpec | null) => void;
  setIdleOutput: (idle_output: InitialOutputMode | null) => void;
  setTemplate: (template: Template) => void;
  setStageLayout: (stage_layout: StageLayout) => void;
  setTimers: (timers: TimerState[]) => void;
  setDeckSections: (
    deck_sections: OutputDeckSection[],
    deck_arrangement?: OutputDeckArrangement | null
  ) => void;
  setSafeAreaPct: (safe_area_pct: number) => void;
  setBackgroundPriority: (priority: BackgroundPriority) => void;
  clearLayer: (target: ClearLayerTarget) => void;
  resetOutput: () => void;
}

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

function commitAndBroadcast(
  set: (partial: Partial<OutputStoreState>) => void,
  get: () => OutputStoreState,
  build_patch: (prev: OutputState) => Partial<Omit<OutputState, 'rev'>>
): void {
  const prev = get().outputState;
  const next_state: OutputState = {
    ...prev,
    ...build_patch(prev),
    rev: prev.rev + 1
  };
  set({ outputState: next_state });
  void getPresenterBridge()?.broadcastOutput(next_state);
}

/**
 * Control-owned Zustand store holding the single source of truth for OutputState.
 * Side effect: actions increment `rev` and send `output:broadcast` over preload IPC.
 */
export const useOutputStore = create<OutputStoreState>((set, get) => ({
  outputState: createInitialOutputState(),

  setOutput: (patch) => {
    commitAndBroadcast(set, get, () => {
      if (patch.clearHeld === undefined && patch.showState !== undefined) {
        if (patch.showState === 'clear') {
          return { ...patch, clearHeld: true };
        }
        if (patch.showState === 'program') {
          return { ...patch, clearHeld: false };
        }
      }
      return patch;
    });
  },

  toggleClearHold: () => {
    commitAndBroadcast(set, get, (prev) => {
      const next_clear = !(prev.clearHeld ?? prev.showState === 'clear');
      if (prev.showState === 'black' || prev.showState === 'logo') {
        return { clearHeld: next_clear };
      }
      return {
        clearHeld: next_clear,
        showState: next_clear ? 'clear' : 'program'
      };
    });
  },

  toggleScreenOverride: (target) => {
    commitAndBroadcast(set, get, (prev) => {
      const is_clear = prev.clearHeld ?? prev.showState === 'clear';
      if (prev.showState === target) {
        return {
          clearHeld: is_clear,
          showState: is_clear ? 'clear' : 'program'
        };
      }
      return {
        clearHeld: is_clear,
        showState: target
      };
    });
  },

  setScreenOverride: (target) => {
    commitAndBroadcast(set, get, (prev) => {
      const is_clear = prev.clearHeld ?? prev.showState === 'clear';
      return {
        clearHeld: is_clear,
        showState: target === 'program' ? (is_clear ? 'clear' : 'program') : target
      };
    });
  },

  presentSlide: (content, next_preview, options) => {
    commitAndBroadcast(set, get, (prev) => {
      // Clear is independent underneath Black/Logo; Black and Logo hold until toggled off, while
      // Clear holds on single-click/Next and exits when double-clicked (releaseClear: true).
      const prev_clear = prev.clearHeld ?? prev.showState === 'clear';
      const next_clear_held =
        prev.showState === 'black' || prev.showState === 'logo'
          ? prev_clear
          : prev_clear && !options?.releaseClear;
      const next_show_state =
        prev.showState === 'black' || prev.showState === 'logo'
          ? prev.showState
          : next_clear_held
            ? 'clear'
            : 'program';

      const active_template = options?.template ?? prev.template;
      const slide_bg = extractSlideBackground(content, active_template);
      const keep_active_media_bg =
        slide_bg !== null &&
        prev.backgroundPriority === 'media' &&
        prev.background !== null &&
        prev.backgroundSource === 'media';

      if (slide_bg !== null && !keep_active_media_bg) {
        return {
          showState: next_show_state,
          clearHeld: next_clear_held,
          idleOutput: null,
          template: active_template,
          background: slide_bg,
          backgroundSource: 'slide',
          cleared: { ...prev.cleared, bg: false, content: false },
          content,
          nextPreview: next_preview,
          nextItemTitle: options?.nextItemTitle,
          ...(options?.deckSections !== undefined ? { deckSections: options.deckSections } : {}),
          ...(options?.deckArrangement !== undefined
            ? { deckArrangement: options.deckArrangement }
            : {})
        };
      }

      // Slide without its own background (or suppressed by backgroundPriority='media') preserves
      // whatever background is currently active (including null if previously cleared).
      return {
        showState: next_show_state,
        clearHeld: next_clear_held,
        idleOutput: null,
        template: active_template,
        cleared: { ...prev.cleared, bg: false, content: false },
        content,
        nextPreview: next_preview,
        nextItemTitle: options?.nextItemTitle,
        ...(options?.deckSections !== undefined ? { deckSections: options.deckSections } : {}),
        ...(options?.deckArrangement !== undefined
          ? { deckArrangement: options.deckArrangement }
          : {})
      };
    });
  },

  setBackground: (background, options) => {
    commitAndBroadcast(set, get, (prev) => {
      const prev_clear = prev.clearHeld ?? prev.showState === 'clear';
      const should_release_clear =
        background !== null &&
        Boolean(options?.releaseClear) &&
        prev.showState !== 'black' &&
        prev.showState !== 'logo';
      const next_clear_held = should_release_clear ? false : prev_clear;
      const next_show_state =
        prev.showState === 'black' || prev.showState === 'logo'
          ? prev.showState
          : next_clear_held
            ? 'clear'
            : 'program';

      return {
        showState: next_show_state,
        clearHeld: next_clear_held,
        idleOutput: background !== null ? null : prev.idleOutput,
        background,
        backgroundSource: background === null ? null : 'media',
        cleared: { ...prev.cleared, bg: true }
      };
    });
  },

  setEmptyBackground: (empty_background) => {
    commitAndBroadcast(set, get, () => ({ emptyBackground: empty_background }));
  },

  setLogoMedia: (logo_media) => {
    commitAndBroadcast(set, get, () => ({ logoMedia: logo_media }));
  },

  setIdleOutput: (idle_output) => {
    commitAndBroadcast(set, get, () => ({ idleOutput: idle_output }));
  },

  setTemplate: (template) => {
    commitAndBroadcast(set, get, () => ({ template }));
  },

  setStageLayout: (stage_layout) => {
    commitAndBroadcast(set, get, () => ({ stageLayout: stage_layout }));
  },

  setTimers: (timers) => {
    commitAndBroadcast(set, get, () => ({ timers }));
  },

  setDeckSections: (deck_sections, deck_arrangement) => {
    const prev_state = get().outputState;
    const prev = prev_state.deckSections ?? [];
    const sections_same =
      prev.length === deck_sections.length &&
      prev.every(
        (item, idx) =>
          item.index === deck_sections[idx]?.index &&
          item.label === deck_sections[idx]?.label &&
          item.type === deck_sections[idx]?.type &&
          item.colorCss === deck_sections[idx]?.colorCss &&
          item.active === deck_sections[idx]?.active
      );

    const has_arrangement_arg = deck_arrangement !== undefined;
    const prev_arr = prev_state.deckArrangement ?? null;
    const next_arr = has_arrangement_arg ? deck_arrangement : prev_arr;
    const arrangement_same =
      !has_arrangement_arg ||
      (prev_arr === null && next_arr === null) ||
      (prev_arr !== null &&
        next_arr !== null &&
        prev_arr.songSlug === next_arr.songSlug &&
        prev_arr.songTitle === next_arr.songTitle &&
        prev_arr.hasCustomArrangement === next_arr.hasCustomArrangement &&
        Boolean(prev_arr.readOnly) === Boolean(next_arr.readOnly) &&
        prev_arr.order.length === next_arr.order.length &&
        prev_arr.order.every((label, idx) => label === next_arr.order[idx]) &&
        prev_arr.availableSections.length === next_arr.availableSections.length &&
        prev_arr.availableSections.every(
          (sec, idx) =>
            sec.label === next_arr.availableSections[idx]?.label &&
            sec.type === next_arr.availableSections[idx]?.type &&
            sec.colorCss === next_arr.availableSections[idx]?.colorCss
        ));

    if (sections_same && arrangement_same) {
      return;
    }
    commitAndBroadcast(set, get, () => ({
      deckSections: deck_sections,
      ...(has_arrangement_arg ? { deckArrangement: deck_arrangement } : {})
    }));
  },

  setSafeAreaPct: (safe_area_pct) => {
    const clamped = Math.min(15, Math.max(0, Number.isFinite(safe_area_pct) ? safe_area_pct : 0));
    commitAndBroadcast(set, get, () => ({ safeAreaPct: clamped }));
  },

  setBackgroundPriority: (priority) => {
    commitAndBroadcast(set, get, () => ({ backgroundPriority: priority }));
  },

  clearLayer: (target) => {
    commitAndBroadcast(set, get, (prev) => {
      switch (target) {
        case 'bg':
          // D21 (amended): Clearing background clears played/promoted background AND hides any
          // slide-owned isBackground element while keeping foreground lyrics visible.
          return {
            background: null,
            backgroundSource: null,
            cleared: { ...prev.cleared, bg: true }
          };
        case 'content':
          return { cleared: { ...prev.cleared, content: true } };
        case 'message':
          return { cleared: { ...prev.cleared, message: true } };
        case 'overlay':
          return { cleared: { ...prev.cleared, overlay: true } };
        case 'audio':
          return {
            cleared: { ...prev.cleared, audio: true },
            audio: { ...prev.audio, status: 'idle' }
          };
        case 'all':
          return {
            background: null,
            backgroundSource: null,
            audio: { ...prev.audio, status: 'idle' },
            cleared: {
              bg: true,
              content: true,
              message: true,
              overlay: true,
              audio: true
            }
          };
      }
    });
  },

  resetOutput: () => {
    set({ outputState: createInitialOutputState() });
  }
}));

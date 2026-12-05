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
  OutputState,
  SlideContent
} from '../../../shared/types';
import { createInitialOutputState, extractSlideBackground } from '../../../shared/types';

export interface OutputStoreState {
  outputState: OutputState;
  setOutput: (patch: Partial<Omit<OutputState, 'rev'>>) => void;
  presentSlide: (content: SlideContent, next_preview?: SlideContent) => void;
  setBackground: (background: BackgroundSpec | null) => void;
  setEmptyBackground: (empty_background: BackgroundSpec | null) => void;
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
    commitAndBroadcast(set, get, () => patch);
  },

  presentSlide: (content, next_preview) => {
    commitAndBroadcast(set, get, (prev) => {
      const slide_bg = extractSlideBackground(content, prev.template);
      const keep_active_media_bg =
        slide_bg !== null &&
        prev.backgroundPriority === 'media' &&
        prev.background !== null &&
        prev.backgroundSource === 'media';

      if (slide_bg !== null && !keep_active_media_bg) {
        return {
          showState: 'program',
          background: slide_bg,
          backgroundSource: 'slide',
          cleared: { ...prev.cleared, bg: false, content: false },
          content,
          nextPreview: next_preview
        };
      }

      // Slide without its own background (or suppressed by backgroundPriority='media') preserves
      // whatever background is currently active (including null if previously cleared).
      return {
        showState: 'program',
        cleared: { ...prev.cleared, bg: false, content: false },
        content,
        nextPreview: next_preview
      };
    });
  },

  setBackground: (background) => {
    commitAndBroadcast(set, get, (prev) => ({
      background,
      backgroundSource: background === null ? null : 'media',
      cleared: { ...prev.cleared, bg: true }
    }));
  },

  setEmptyBackground: (empty_background) => {
    commitAndBroadcast(set, get, () => ({ emptyBackground: empty_background }));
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

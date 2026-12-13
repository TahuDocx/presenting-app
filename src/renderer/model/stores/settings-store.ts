/**
 * renderer/model/stores/settings-store -- Machine and portable library settings store with IPC persistence.
 * Layer: renderer/model/stores  Rank: 3  (imports shared/* and lib/* only; NEVER imports sibling stores)
 * Invariant: Applies document theme attribute immediately and returns typed IpcResult<T> without throwing.
 */
import { create } from 'zustand';
import type { PresenterBridge } from '../../../shared/ipc';
import type {
  AppError,
  IpcResult,
  LibrarySettings,
  MachineSettings,
  Settings,
  WorkspaceLayoutState
} from '../../../shared/types';
import { DEFAULT_TEMPLATES_MAP, DEFAULT_WORKSPACE_LAYOUT } from '../../../shared/types';
import { clampWorkspaceLayout } from '../../lib/resize';

export const DEFAULT_MACHINE_FALLBACK: MachineSettings = {
  schemaVersion: 1,
  libraryFolder: null,
  outputMonitor: null,
  stageMonitor: null,
  confidenceMonitor: null,
  remote: {
    enabled: false,
    port: 7777
  },
  pinLength: 4,
  safeAreaPct: 0,
  workspaceLayout: { ...DEFAULT_WORKSPACE_LAYOUT }
};

export const DEFAULT_LIBRARY_FALLBACK: LibrarySettings = {
  schemaVersion: 1,
  theme: 'dark',
  accent: '#EC9C14',
  mediaFolder: null,
  logoMedia: null,
  defaultTemplates: { ...DEFAULT_TEMPLATES_MAP },
  maxLinesPerSlide: 2,
  defaultSongEmptySlide: 'start',
  endOfDeckAction: 'stop',
  initialOutput: 'black',
  crossItemNext: 'nextItem',
  versesPerSlide: 1,
  showVerseNumbers: true,
  autosaveIntervalMs: 1500,
  backupKeepN: 10,
  confirmOnDelete: true,
  reopenLastOnStartup: true,
  autoShrinkMinPt: 16,
  mediaClickBehavior: 'singlePreviewDoubleShow',
  backgroundPriority: 'slide',
  emptyBackground: { mode: 'black' },
  clickerRejection: { enabled: false, keys: [] }
};

export interface SettingsStoreState {
  machine: MachineSettings;
  library: LibrarySettings;
  loaded: boolean;
  loading: boolean;
  lastError: AppError | null;
  loadSettings: () => Promise<IpcResult<Settings>>;
  updateMachineSettings: (patch: Partial<MachineSettings>) => Promise<IpcResult<MachineSettings>>;
  updateLibrarySettings: (patch: Partial<LibrarySettings>) => Promise<IpcResult<LibrarySettings>>;
  updateWorkspaceLayout: (
    patch: Partial<WorkspaceLayoutState>
  ) => Promise<IpcResult<MachineSettings>>;
  toggleTheme: () => Promise<IpcResult<LibrarySettings>>;
  reset: () => void;
}

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

function cloneMachineFallback(): MachineSettings {
  return {
    ...DEFAULT_MACHINE_FALLBACK,
    remote: { ...DEFAULT_MACHINE_FALLBACK.remote },
    workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout }
  };
}

function cloneLibraryFallback(): LibrarySettings {
  const empty_bg =
    DEFAULT_LIBRARY_FALLBACK.emptyBackground.mode === 'media'
      ? {
          mode: 'media' as const,
          media: { ...DEFAULT_LIBRARY_FALLBACK.emptyBackground.media }
        }
      : { mode: DEFAULT_LIBRARY_FALLBACK.emptyBackground.mode };

  return {
    ...DEFAULT_LIBRARY_FALLBACK,
    defaultTemplates: { ...DEFAULT_LIBRARY_FALLBACK.defaultTemplates },
    emptyBackground: empty_bg,
    clickerRejection: {
      enabled: DEFAULT_LIBRARY_FALLBACK.clickerRejection.enabled,
      keys: [...DEFAULT_LIBRARY_FALLBACK.clickerRejection.keys]
    }
  };
}

function applyDocumentTheme(theme: 'dark' | 'light'): void {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.theme = theme;
  }
}

function toInternalError(err: unknown, fallback_message: string): AppError {
  return {
    code: 'INTERNAL',
    message: err instanceof Error && err.message ? err.message : fallback_message
  };
}

/**
 * Zustand store managing machine-local and portable library settings.
 * Side effect: reads/writes settings via `window.presenter` IPC and updates `document.documentElement.dataset.theme`.
 */
export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  machine: cloneMachineFallback(),
  library: cloneLibraryFallback(),
  loaded: false,
  loading: false,
  lastError: null,

  loadSettings: async () => {
    set({ loading: true });
    const bridge = getPresenterBridge();
    if (!bridge) {
      const { machine, library } = get();
      applyDocumentTheme(library.theme);
      set({ loaded: true, loading: false, lastError: null });
      return { ok: true, data: { machine, library } };
    }

    try {
      const res = await bridge.getSettings();
      if (!res.ok) {
        set({ loading: false, lastError: res.error });
        return res;
      }

      applyDocumentTheme(res.data.library.theme);
      set({
        machine: res.data.machine,
        library: {
          ...cloneLibraryFallback(),
          ...res.data.library,
          clickerRejection: res.data.library.clickerRejection
            ? {
                enabled: Boolean(res.data.library.clickerRejection.enabled),
                keys: [...res.data.library.clickerRejection.keys]
              }
            : { enabled: false, keys: [] }
        },
        loaded: true,
        loading: false,
        lastError: null
      });
      return res;
    } catch (err) {
      const app_error = toInternalError(err, 'Failed to load settings');
      set({ loading: false, lastError: app_error });
      return { ok: false, error: app_error };
    }
  },

  updateMachineSettings: async (patch) => {
    const prev = get().machine;
    const next_machine: MachineSettings = {
      ...prev,
      ...patch,
      remote: {
        ...prev.remote,
        ...(patch.remote ?? {})
      },
      workspaceLayout: {
        ...prev.workspaceLayout,
        ...(patch.workspaceLayout ?? {})
      }
    };

    // Update UI state immediately so splitter drags and toggles remain zero-latency.
    set({ machine: next_machine });

    const bridge = getPresenterBridge();
    if (!bridge) {
      set({ lastError: null });
      return { ok: true, data: next_machine };
    }

    try {
      const res = await bridge.saveMachineSettings(patch);
      if (!res.ok) {
        set({ lastError: res.error });
        return res;
      }
      set({ lastError: null });
      return res;
    } catch (err) {
      const app_error = toInternalError(err, 'Failed to save machine settings');
      set({ lastError: app_error });
      return { ok: false, error: app_error };
    }
  },

  updateLibrarySettings: async (patch) => {
    const prev = get().library;
    const next_library: LibrarySettings = {
      ...prev,
      ...patch,
      defaultTemplates: {
        ...prev.defaultTemplates,
        ...(patch.defaultTemplates ?? {})
      },
      clickerRejection: patch.clickerRejection
        ? {
            enabled: Boolean(patch.clickerRejection.enabled),
            keys: [...patch.clickerRejection.keys]
          }
        : {
            enabled: prev.clickerRejection.enabled,
            keys: [...prev.clickerRejection.keys]
          }
    };

    if (patch.theme !== undefined) {
      applyDocumentTheme(next_library.theme);
    }
    set({ library: next_library });

    const bridge = getPresenterBridge();
    if (!bridge) {
      set({ lastError: null });
      return { ok: true, data: next_library };
    }

    try {
      const res = await bridge.saveLibrarySettings(patch);
      if (!res.ok) {
        set({ lastError: res.error });
        return res;
      }
      set({ lastError: null });
      return res;
    } catch (err) {
      const app_error = toInternalError(err, 'Failed to save library settings');
      set({ lastError: app_error });
      return { ok: false, error: app_error };
    }
  },

  updateWorkspaceLayout: async (patch) => {
    const current_layout = get().machine.workspaceLayout;
    const clamped_layout = clampWorkspaceLayout({
      ...current_layout,
      ...patch
    });
    return get().updateMachineSettings({ workspaceLayout: clamped_layout });
  },

  toggleTheme: async () => {
    const next_theme = get().library.theme === 'dark' ? 'light' : 'dark';
    return get().updateLibrarySettings({ theme: next_theme });
  },

  reset: () => {
    const default_library = cloneLibraryFallback();
    applyDocumentTheme(default_library.theme);
    set({
      machine: cloneMachineFallback(),
      library: default_library,
      loaded: false,
      loading: false,
      lastError: null
    });
  }
}));

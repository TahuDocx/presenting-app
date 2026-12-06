/**
 * renderer/model/stores/control-store -- Control studio workspace state and cross-store orchestrator.
 * Layer: renderer/model/stores  Rank: 4  (composes lower-rank output, settings, and toasts stores)
 * Invariant: Only Rank 4 store; orchestrates settings, output sync, and non-blocking error reporting.
 */
import { create } from 'zustand';
import type { PresenterBridge } from '../../../shared/ipc';
import type {
  BottomBinTabId,
  InspectorTabId,
  LibraryFilterKind,
  StudioMode
} from '../../../shared/types';
import { resolveEmptyBackground } from '../../../shared/types';
import { useOutputStore } from './output-store';
import { useSettingsStore } from './settings-store';
import { useToastsStore } from './toasts-store';

export interface OutputsOpenState {
  output: boolean;
  stage: boolean;
  confidence: boolean;
}

export interface ControlStoreState {
  mode: StudioMode;
  viewMode: 'grid' | 'list';
  inspectorTab: InspectorTabId;
  librarySearch: string;
  libraryFilter: LibraryFilterKind;
  outputsOpen: OutputsOpenState;
  lastShortcut: string;
  statusMessage: string;
  initializeStudio: () => Promise<void>;
  setMode: (mode: StudioMode) => void;
  setViewMode: (view_mode: 'grid' | 'list') => void;
  setInspectorTab: (tab: InspectorTabId) => void;
  setLibrarySearch: (query: string) => void;
  setLibraryFilter: (filter: LibraryFilterKind) => void;
  setBottomTab: (tab: BottomBinTabId) => Promise<void>;
  toggleBottomBin: () => Promise<void>;
  setBottomBinCollapsed: (collapsed: boolean) => Promise<void>;
  toggleTheme: () => Promise<void>;
  toggleOutputWindow: (kind: 'output' | 'stage' | 'confidence') => void;
  setLastShortcut: (shortcut: string) => void;
  triggerForcedIpcError: () => Promise<void>;
  reset: () => void;
}

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

const INITIAL_OUTPUTS_OPEN: OutputsOpenState = {
  output: false,
  stage: false,
  confidence: false
};

/**
 * Zustand store orchestrating Control Studio UI state across settings, output, and toast stores.
 * Side effect: initializes settings via IPC, broadcasts initial output preferences, and reports IPC errors.
 */
export const useControlStore = create<ControlStoreState>((set, get) => ({
  mode: 'show',
  viewMode: 'grid',
  inspectorTab: 'groups',
  librarySearch: '',
  libraryFilter: 'all',
  outputsOpen: { ...INITIAL_OUTPUTS_OPEN },
  lastShortcut: 'None',
  statusMessage: 'Ready',

  initializeStudio: async () => {
    const res = await useSettingsStore.getState().loadSettings();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to load settings');
    }

    const { library } = useSettingsStore.getState();
    const output_store = useOutputStore.getState();
    output_store.setEmptyBackground(
      resolveEmptyBackground(library.emptyBackground, library.logoMedia)
    );
    output_store.setBackgroundPriority(library.backgroundPriority);
  },

  setMode: (mode) => {
    set({ mode });
  },

  setViewMode: (view_mode) => {
    set({ viewMode: view_mode });
  },

  setInspectorTab: (tab) => {
    set({ inspectorTab: tab });
  },

  setLibrarySearch: (query) => {
    set({ librarySearch: query });
  },

  setLibraryFilter: (filter) => {
    set({ libraryFilter: filter });
  },

  setBottomTab: async (tab) => {
    const res = await useSettingsStore
      .getState()
      .updateWorkspaceLayout({ activeBottomTab: tab, bottomBinCollapsed: false });
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save workspace layout');
    }
  },

  toggleBottomBin: async () => {
    const current_collapsed = useSettingsStore.getState().machine.workspaceLayout.bottomBinCollapsed;
    await get().setBottomBinCollapsed(!current_collapsed);
  },

  setBottomBinCollapsed: async (collapsed) => {
    const res = await useSettingsStore
      .getState()
      .updateWorkspaceLayout({ bottomBinCollapsed: collapsed });
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save workspace layout');
    }
  },

  toggleTheme: async () => {
    const res = await useSettingsStore.getState().toggleTheme();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save theme');
    }
  },

  toggleOutputWindow: (kind) => {
    set((state) => ({
      outputsOpen: {
        ...state.outputsOpen,
        [kind]: !state.outputsOpen[kind]
      }
    }));
  },

  setLastShortcut: (shortcut) => {
    set({ lastShortcut: shortcut });
  },

  triggerForcedIpcError: async () => {
    const bridge = getPresenterBridge();
    if (!bridge?.forceTestError) {
      useToastsStore.getState().reportError(
        {
          code: 'INTERNAL',
          message: 'Simulated IPC test error',
          detail: 'No preload bridge available'
        },
        'IPC Error'
      );
      return;
    }

    try {
      const res = await bridge.forceTestError();
      if (!res.ok) {
        useToastsStore.getState().reportError(res.error, 'IPC Error');
      }
    } catch (err) {
      useToastsStore.getState().reportError(err, 'IPC Error');
    }
  },

  reset: () => {
    set({
      mode: 'show',
      viewMode: 'grid',
      inspectorTab: 'groups',
      librarySearch: '',
      libraryFilter: 'all',
      outputsOpen: { ...INITIAL_OUTPUTS_OPEN },
      lastShortcut: 'None',
      statusMessage: 'Ready'
    });
  }
}));

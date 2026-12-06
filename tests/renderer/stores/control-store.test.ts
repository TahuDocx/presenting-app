/**
 * tests/renderer/stores/control-store -- Unit tests for useControlStore orchestration across lower-rank stores.
 * Layer: tests/renderer  Rank: test  (verifies initializeStudio, bottomBin, theme, mode, and forced IPC error toast)
 * Invariant: Errors from IPC or settings forward cleanly to useToastsStore without throwing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type { IpcResult, LibrarySettings, MachineSettings, OutputState, Settings } from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';

function installControlMocks(): {
  getSettings: ReturnType<typeof vi.fn<() => Promise<IpcResult<Settings>>>>;
  saveMachineSettings: ReturnType<typeof vi.fn<(patch: Partial<MachineSettings>) => Promise<IpcResult<MachineSettings>>>>;
  saveLibrarySettings: ReturnType<typeof vi.fn<(patch: Partial<LibrarySettings>) => Promise<IpcResult<LibrarySettings>>>>;
  broadcastOutput: ReturnType<typeof vi.fn<(state: OutputState) => Promise<IpcResult<OutputState>>>>;
  forceTestError: ReturnType<typeof vi.fn<() => Promise<IpcResult<void>>>>;
  logError: ReturnType<typeof vi.fn<(message: string, detail?: string) => Promise<IpcResult<void>>>>;
} {
  const getSettings = vi.fn(async (): Promise<IpcResult<Settings>> => ({
    ok: true,
    data: {
      machine: {
        ...DEFAULT_MACHINE_FALLBACK,
        workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout }
      },
      library: {
        ...DEFAULT_LIBRARY_FALLBACK,
        logoMedia: 'media://church-logo.png',
        emptyBackground: { mode: 'logo' },
        backgroundPriority: 'media'
      }
    }
  }));
  const saveMachineSettings = vi.fn(
    async (patch: Partial<MachineSettings>): Promise<IpcResult<MachineSettings>> => ({
      ok: true,
      data: {
        ...DEFAULT_MACHINE_FALLBACK,
        ...patch,
        remote: { ...DEFAULT_MACHINE_FALLBACK.remote, ...(patch.remote ?? {}) },
        workspaceLayout: {
          ...DEFAULT_MACHINE_FALLBACK.workspaceLayout,
          ...(patch.workspaceLayout ?? {})
        }
      }
    })
  );
  const saveLibrarySettings = vi.fn(
    async (patch: Partial<LibrarySettings>): Promise<IpcResult<LibrarySettings>> => ({
      ok: true,
      data: { ...DEFAULT_LIBRARY_FALLBACK, ...patch }
    })
  );
  const broadcastOutput = vi.fn(async (state: OutputState): Promise<IpcResult<OutputState>> => ({
    ok: true,
    data: state
  }));
  const forceTestError = vi.fn(async (): Promise<IpcResult<void>> => ({
    ok: false,
    error: { code: 'INTERNAL', message: 'Forced IPC test failure', detail: 'debug-probe' }
  }));
  const logError = vi.fn(async (): Promise<IpcResult<void>> => ({ ok: true, data: undefined }));

  const mock_bridge: Partial<PresenterBridge> = {
    getSettings,
    saveMachineSettings,
    saveLibrarySettings,
    broadcastOutput,
    forceTestError,
    logError
  };
  Object.defineProperty(window, 'presenter', {
    value: mock_bridge,
    configurable: true,
    writable: true
  });

  return {
    getSettings,
    saveMachineSettings,
    saveLibrarySettings,
    broadcastOutput,
    forceTestError,
    logError
  };
}

describe('useControlStore', () => {
  let mocks: ReturnType<typeof installControlMocks>;

  beforeEach(() => {
    mocks = installControlMocks();
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('initializeStudio_loads_settings_and_syncs_outputStore_background_fields', async () => {
    await useControlStore.getState().initializeStudio();

    expect(useSettingsStore.getState().loaded).toBe(true);
    expect(useOutputStore.getState().outputState.emptyBackground).toEqual({
      kind: 'image',
      src: 'media://church-logo.png',
      fit: 'contain',
      muted: true,
      loop: true
    });
    expect(useOutputStore.getState().outputState.backgroundPriority).toBe('media');
    expect(useToastsStore.getState().toasts).toHaveLength(0);
  });

  it('initializeStudio_reports_toast_when_settings_load_fails', async () => {
    mocks.getSettings.mockResolvedValueOnce({
      ok: false,
      error: { code: 'CORRUPT_DATA', message: 'Bad settings JSON' }
    });

    await useControlStore.getState().initializeStudio();

    expect(useToastsStore.getState().toasts).toHaveLength(1);
    expect(useToastsStore.getState().toasts[0]).toMatchObject({
      tone: 'error',
      title: 'Bad settings JSON'
    });
  });

  it('updates_mode_viewMode_inspectorTab_search_filter_outputs_and_shortcut', () => {
    useControlStore.getState().setMode('edit');
    useControlStore.getState().setViewMode('list');
    useControlStore.getState().setInspectorTab('overlays');
    useControlStore.getState().setLibrarySearch('grace');
    useControlStore.getState().setLibraryFilter('song');
    useControlStore.getState().toggleOutputWindow('output');
    useControlStore.getState().setLastShortcut('Ctrl+Shift+O');

    const state = useControlStore.getState();
    expect(state.mode).toBe('edit');
    expect(state.viewMode).toBe('list');
    expect(state.inspectorTab).toBe('overlays');
    expect(state.librarySearch).toBe('grace');
    expect(state.libraryFilter).toBe('song');
    expect(state.outputsOpen).toEqual({ output: true, stage: false, confidence: false });
    expect(state.lastShortcut).toBe('Ctrl+Shift+O');
  });

  it('manages_bottomBin_tabs_collapse_and_theme_toggles_with_error_forwarding', async () => {
    await useControlStore.getState().setBottomBinCollapsed(true);
    expect(useSettingsStore.getState().machine.workspaceLayout.bottomBinCollapsed).toBe(true);

    // Selecting a tab expands bottom bin automatically
    await useControlStore.getState().setBottomTab('bible');
    expect(useSettingsStore.getState().machine.workspaceLayout).toMatchObject({
      activeBottomTab: 'bible',
      bottomBinCollapsed: false
    });

    await useControlStore.getState().toggleBottomBin();
    expect(useSettingsStore.getState().machine.workspaceLayout.bottomBinCollapsed).toBe(true);

    await useControlStore.getState().toggleTheme();
    expect(useSettingsStore.getState().library.theme).toBe('light');

    mocks.saveLibrarySettings.mockResolvedValueOnce({
      ok: false,
      error: { code: 'IO_ERROR', message: 'Cannot write library settings' }
    });
    await useControlStore.getState().toggleTheme();
    expect(useToastsStore.getState().toasts).toHaveLength(1);
    expect(useToastsStore.getState().toasts[0].title).toBe('Cannot write library settings');
  });

  it('triggerForcedIpcError_surfaces_non_blocking_error_toast_with_and_without_bridge', async () => {
    await useControlStore.getState().triggerForcedIpcError();

    expect(mocks.forceTestError).toHaveBeenCalledTimes(1);
    expect(useToastsStore.getState().toasts).toHaveLength(1);
    expect(useToastsStore.getState().toasts[0]).toMatchObject({
      tone: 'error',
      title: 'Forced IPC test failure',
      detail: '[INTERNAL] debug-probe'
    });
    expect(mocks.logError).toHaveBeenCalledTimes(1);

    // Without preload bridge, still notifies with simulated error
    Object.defineProperty(window, 'presenter', {
      value: undefined,
      configurable: true,
      writable: true
    });
    await useControlStore.getState().triggerForcedIpcError();
    expect(useToastsStore.getState().toasts).toHaveLength(2);
    expect(useToastsStore.getState().toasts[1].tone).toBe('error');
  });
});

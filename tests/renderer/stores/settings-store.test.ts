/**
 * tests/renderer/stores/settings-store -- Unit tests for useSettingsStore load, save, theme, and layout updates.
 * Layer: tests/renderer  Rank: test  (verifies IPC load/save, fallback defaults, theme dataset, and error returns)
 * Invariant: Never throws on failed IPC; updates document.documentElement.dataset.theme when theme changes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type { IpcResult, LibrarySettings, MachineSettings, Settings } from '../../../src/shared/types';
import { WORKSPACE_LIMITS } from '../../../src/renderer/lib/resize';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';

function installMockSettingsBridge(overrides?: Partial<PresenterBridge>): {
  getSettings: ReturnType<typeof vi.fn<() => Promise<IpcResult<Settings>>>>;
  saveMachineSettings: ReturnType<typeof vi.fn<(patch: Partial<MachineSettings>) => Promise<IpcResult<MachineSettings>>>>;
  saveLibrarySettings: ReturnType<typeof vi.fn<(patch: Partial<LibrarySettings>) => Promise<IpcResult<LibrarySettings>>>>;
} {
  const getSettings = vi.fn(async (): Promise<IpcResult<Settings>> => ({
    ok: true,
    data: {
      machine: { ...DEFAULT_MACHINE_FALLBACK, workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout } },
      library: { ...DEFAULT_LIBRARY_FALLBACK }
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
      data: {
        ...DEFAULT_LIBRARY_FALLBACK,
        ...patch
      }
    })
  );

  Object.defineProperty(window, 'presenter', {
    value: {
      getSettings,
      saveMachineSettings,
      saveLibrarySettings,
      ...overrides
    },
    configurable: true,
    writable: true
  });

  return { getSettings, saveMachineSettings, saveLibrarySettings };
}

describe('useSettingsStore', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.theme;
    useSettingsStore.getState().reset();
  });

  it('loads_settings_via_IPC_and_applies_document_theme', async () => {
    const mocks = installMockSettingsBridge();
    mocks.getSettings.mockResolvedValueOnce({
      ok: true,
      data: {
        machine: {
          ...DEFAULT_MACHINE_FALLBACK,
          pinLength: 6
        },
        library: {
          ...DEFAULT_LIBRARY_FALLBACK,
          theme: 'light'
        }
      }
    });

    const result = await useSettingsStore.getState().loadSettings();

    expect(result.ok).toBe(true);
    expect(useSettingsStore.getState().loaded).toBe(true);
    expect(useSettingsStore.getState().loading).toBe(false);
    expect(useSettingsStore.getState().lastError).toBeNull();
    expect(useSettingsStore.getState().machine.pinLength).toBe(6);
    expect(useSettingsStore.getState().library.theme).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('falls_back_to_defaults_when_window_presenter_is_absent', async () => {
    Object.defineProperty(window, 'presenter', {
      value: undefined,
      configurable: true,
      writable: true
    });

    const result = await useSettingsStore.getState().loadSettings();

    expect(result.ok).toBe(true);
    expect(useSettingsStore.getState().loaded).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('records_lastError_and_returns_failure_when_getSettings_fails', async () => {
    const mocks = installMockSettingsBridge();
    mocks.getSettings.mockResolvedValueOnce({
      ok: false,
      error: { code: 'IO_ERROR', message: 'Cannot read settings' }
    });

    const result = await useSettingsStore.getState().loadSettings();

    expect(result).toEqual({
      ok: false,
      error: { code: 'IO_ERROR', message: 'Cannot read settings' }
    });
    expect(useSettingsStore.getState().loading).toBe(false);
    expect(useSettingsStore.getState().lastError).toEqual({
      code: 'IO_ERROR',
      message: 'Cannot read settings'
    });
  });

  it('deep_merges_machine_settings_and_clamps_workspace_layout', async () => {
    const mocks = installMockSettingsBridge();

    const machine_res = await useSettingsStore.getState().updateMachineSettings({
      remote: { enabled: true, port: 8080 }
    });
    expect(machine_res.ok).toBe(true);
    expect(useSettingsStore.getState().machine.remote).toEqual({ enabled: true, port: 8080 });
    expect(mocks.saveMachineSettings).toHaveBeenCalledWith({
      remote: { enabled: true, port: 8080 }
    });

    const layout_res = await useSettingsStore.getState().updateWorkspaceLayout({
      leftColumnWidthPx: 50,
      bottomBinCollapsed: true,
      activeBottomTab: 'timers'
    });
    expect(layout_res.ok).toBe(true);
    expect(useSettingsStore.getState().machine.workspaceLayout).toMatchObject({
      leftColumnWidthPx: WORKSPACE_LIMITS.leftMinPx,
      bottomBinCollapsed: true,
      activeBottomTab: 'timers'
    });
  });

  it('toggles_theme_updates_dataset_and_returns_IPC_error_on_save_failure', async () => {
    const mocks = installMockSettingsBridge();

    const ok_res = await useSettingsStore.getState().toggleTheme();
    expect(ok_res.ok).toBe(true);
    expect(useSettingsStore.getState().library.theme).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(mocks.saveLibrarySettings).toHaveBeenCalledWith({ theme: 'light' });

    mocks.saveLibrarySettings.mockResolvedValueOnce({
      ok: false,
      error: { code: 'IO_ERROR', message: 'Read-only filesystem' }
    });

    const fail_res = await useSettingsStore.getState().toggleTheme();
    expect(fail_res).toEqual({
      ok: false,
      error: { code: 'IO_ERROR', message: 'Read-only filesystem' }
    });
    expect(useSettingsStore.getState().lastError).toEqual({
      code: 'IO_ERROR',
      message: 'Read-only filesystem'
    });
  });
});

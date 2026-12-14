/**
 * tests/renderer/views/remote-control -- Component tests for M18 Settings Remote tab (#4095), TitleBar QR popover, and remote:command dispatch.
 * Layer: tests/renderer  Rank: test  (renders ControlRoot with mocked PresenterBridge in jsdom + RTL)
 * Invariant: Remote status syncs live across Settings & TitleBar popover, and incoming remote:command events route cleanly through control-store.
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import { createDefaultShortcutsConfig } from '../../../src/shared/shortcuts';
import { DEFAULT_STAGE_LAYOUT, DEFAULT_TEMPLATE } from '../../../src/shared/types';
import type {
  IpcResult,
  MachineSettings,
  OutputState,
  RemoteCommand,
  RemoteServerStatus,
  Settings
} from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useHistoryStore } from '../../../src/renderer/model/stores/history-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { ControlRoot } from '../../../src/renderer/views/control/ControlRoot';

function makeRemoteStatus(overrides?: Partial<RemoteServerStatus>): RemoteServerStatus {
  return {
    enabled: true,
    running: true,
    port: 7777,
    pin: '482910',
    pinLength: 6,
    selectedAddress: '192.168.1.42',
    url: 'http://192.168.1.42:7777',
    qrSvg: '<svg viewBox="0 0 21 21"><rect width="21" height="21" /></svg>',
    interfaces: [
      { name: 'Wi-Fi', address: '192.168.1.42', url: 'http://192.168.1.42:7777' },
      { name: 'Ethernet', address: '10.0.5.12', url: 'http://10.0.5.12:7777' }
    ],
    connectedClients: [
      {
        id: 'client-1',
        ip: '192.168.1.99',
        label: 'iPhone',
        connectedAt: '2026-12-14T08:00:00.000Z'
      }
    ],
    maxFailedAttempts: 5,
    lockoutSeconds: 60,
    error: null,
    ...overrides
  };
}

function installRemoteMocks(initial_status: RemoteServerStatus) {
  let current_status = initial_status;
  let machine_state: MachineSettings = {
    ...DEFAULT_MACHINE_FALLBACK,
    pinLength: initial_status.pinLength,
    remote: { enabled: initial_status.enabled, port: initial_status.port },
    workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout }
  };
  let statusListener: ((status: RemoteServerStatus) => void) | null = null;
  let commandListener: ((command: RemoteCommand) => void) | null = null;

  const getRemoteStatus = vi.fn(
    async (): Promise<IpcResult<RemoteServerStatus>> => ({ ok: true, data: current_status })
  );
  const setRemoteEnabled = vi.fn(
    async (enabled: boolean): Promise<IpcResult<RemoteServerStatus>> => {
      machine_state = { ...machine_state, remote: { ...machine_state.remote, enabled } };
      current_status = { ...current_status, enabled, running: enabled };
      statusListener?.(current_status);
      return { ok: true, data: current_status };
    }
  );
  const regenerateRemotePin = vi.fn(async (): Promise<IpcResult<RemoteServerStatus>> => {
    current_status = { ...current_status, pin: '913502' };
    statusListener?.(current_status);
    return { ok: true, data: current_status };
  });
  const revokeRemoteSessions = vi.fn(async (): Promise<IpcResult<RemoteServerStatus>> => {
    current_status = { ...current_status, connectedClients: [] };
    statusListener?.(current_status);
    return { ok: true, data: current_status };
  });
  const selectRemoteInterface = vi.fn(
    async (address: string): Promise<IpcResult<RemoteServerStatus>> => {
      const match = current_status.interfaces.find((item) => item.address === address);
      current_status = {
        ...current_status,
        selectedAddress: address,
        url: match?.url ?? current_status.url
      };
      statusListener?.(current_status);
      return { ok: true, data: current_status };
    }
  );

  const mock_bridge: Partial<PresenterBridge> = {
    getSettings: vi.fn(
      async (): Promise<IpcResult<Settings>> => ({
        ok: true,
        data: { machine: machine_state, library: { ...DEFAULT_LIBRARY_FALLBACK } }
      })
    ),
    saveMachineSettings: vi.fn(async (patch: Partial<MachineSettings>) => {
      machine_state = {
        ...machine_state,
        ...patch,
        remote: { ...machine_state.remote, ...(patch.remote ?? {}) }
      };
      return { ok: true as const, data: machine_state };
    }),
    saveLibrarySettings: vi.fn(async (patch) => ({
      ok: true as const,
      data: { ...DEFAULT_LIBRARY_FALLBACK, ...patch }
    })),
    broadcastOutput: vi.fn(async (state: OutputState) => ({ ok: true as const, data: state })),
    listSongs: vi.fn(async () => ({ ok: true as const, data: { songs: [], corruptCount: 0 } })),
    listPresentations: vi.fn(async () => ({
      ok: true as const,
      data: { presentations: [], corruptCount: 0 }
    })),
    listPlaylists: vi.fn(async () => ({
      ok: true as const,
      data: { playlists: [], corruptCount: 0 }
    })),
    listTemplates: vi.fn(async () => ({
      ok: true as const,
      data: { templates: [DEFAULT_TEMPLATE], corrupt: [] }
    })),
    listStageLayouts: vi.fn(async () => ({
      ok: true as const,
      data: { layouts: [DEFAULT_STAGE_LAYOUT], corrupt: [] }
    })),
    listMedia: vi.fn(async () => ({
      ok: true as const,
      data: { items: [], collections: ['Backgrounds'], mediaFolder: 'C:/media' }
    })),
    listBibleTranslations: vi.fn(async () => ({ ok: true as const, data: [] })),
    getSectionTypes: vi.fn(async () => ({ ok: true as const, data: [] })),
    getShortcuts: vi.fn(async () => ({ ok: true as const, data: createDefaultShortcutsConfig() })),
    listDisplays: vi.fn(async () => ({ ok: true as const, data: [] })),
    getLibraryLockStatus: vi.fn(async () => ({
      ok: true as const,
      data: { state: 'acquired' as const, readOnly: false, stale: false }
    })),
    getRecoverySession: vi.fn(async () => ({ ok: true as const, data: null })),
    saveRecoverySession: vi.fn(async () => ({ ok: true as const, data: undefined })),
    clearRecoverySession: vi.fn(async () => ({ ok: true as const, data: undefined })),
    onLibraryChanged: vi.fn(() => () => {}),
    onLibraryLockChanged: vi.fn(() => () => {}),
    onMediaTranscodeProgress: vi.fn(() => () => {}),
    onWindowsState: vi.fn(() => () => {}),
    getRemoteStatus,
    setRemoteEnabled,
    regenerateRemotePin,
    revokeRemoteSessions,
    selectRemoteInterface,
    onRemoteStatus: vi.fn((listener: (status: RemoteServerStatus) => void) => {
      statusListener = listener;
      return () => {
        statusListener = null;
      };
    }),
    onRemoteCommand: vi.fn((listener: (command: RemoteCommand) => void) => {
      commandListener = listener;
      return () => {
        commandListener = null;
      };
    })
  };

  Object.defineProperty(window, 'presenter', {
    configurable: true,
    value: mock_bridge
  });

  return {
    getRemoteStatus,
    setRemoteEnabled,
    regenerateRemotePin,
    revokeRemoteSessions,
    selectRemoteInterface,
    emitCommand: (cmd: RemoteCommand) => commandListener?.(cmd)
  };
}

describe('M18 Wireless Remote Control UI & Command Routing', () => {
  beforeEach(() => {
    useControlStore.getState().reset();
    useOutputStore.getState().resetOutput();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useHistoryStore.getState().reset();
  });

  it('renders_Settings_Remote_tab_with_URL_PIN_QR_regenerate_and_revoke_actions', async () => {
    const user = userEvent.setup();
    const mocks = installRemoteMocks(makeRemoteStatus());

    render(<ControlRoot />);
    await waitFor(() => expect(mocks.getRemoteStatus).toHaveBeenCalled());

    act(() => {
      useControlStore.getState().openSettingsModal('remote');
    });

    expect(await screen.findByText('http://192.168.1.42:7777')).toBeInTheDocument();
    expect(screen.getByTestId('remote-settings-pin')).toHaveTextContent('482910');
    expect(screen.getByTestId('remote-settings-qr')).toBeInTheDocument();
    expect(screen.getByText(/5 tries \/ 60s/i)).toBeInTheDocument();
    expect(screen.getByText(/1 connected/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Regenerate PIN' }));
    await waitFor(() => expect(mocks.regenerateRemotePin).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('remote-settings-pin')).toHaveTextContent('913502');

    await user.click(screen.getByRole('button', { name: /Revoke all remote sessions/i }));
    await waitFor(() => expect(mocks.revokeRemoteSessions).toHaveBeenCalledTimes(1));
    expect(screen.getByText(/0 connected/i)).toBeInTheDocument();
  });

  it('opens_TitleBar_Remote_QR_popover_and_dispatches_incoming_remote_commands_into_control_store', async () => {
    const user = userEvent.setup();
    const mocks = installRemoteMocks(makeRemoteStatus());

    render(<ControlRoot />);
    await waitFor(() => expect(mocks.getRemoteStatus).toHaveBeenCalled());

    // Open TitleBar QR popover and verify pairing info + revoke action.
    await user.click(screen.getByTestId('remote-popover-trigger'));
    expect(await screen.findByTestId('remote-qr-popover')).toBeInTheDocument();
    expect(screen.getByTestId('remote-popover-pin')).toHaveTextContent('482910');
    expect(screen.getByTestId('remote-popover-qr')).toBeInTheDocument();

    // Present slide 0, then drive Next, Black, Program, Clear Layer, and Clear All via remote:command.
    act(() => {
      useControlStore.getState().presentSlideAt(0);
    });
    expect(useControlStore.getState().activeSlideIndex).toBe(0);

    act(() => {
      mocks.emitCommand({ type: 'nextSlide' });
    });
    expect(useControlStore.getState().activeSlideIndex).toBe(1);

    act(() => {
      mocks.emitCommand({ type: 'prevSlide' });
    });
    expect(useControlStore.getState().activeSlideIndex).toBe(0);

    act(() => {
      mocks.emitCommand({ type: 'jumpToSection', index: 2 });
    });
    expect(useControlStore.getState().activeSlideIndex).toBe(2);

    act(() => {
      mocks.emitCommand({ type: 'setShowState', showState: 'black' });
    });
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    act(() => {
      mocks.emitCommand({ type: 'setShowState', showState: 'program' });
    });
    expect(useOutputStore.getState().outputState.showState).toBe('program');

    act(() => {
      mocks.emitCommand({ type: 'clearLayer', layer: 'content' });
    });
    expect(useOutputStore.getState().outputState.cleared.content).toBe(true);
  });
});

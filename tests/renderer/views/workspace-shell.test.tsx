/**
 * tests/renderer/views/workspace-shell -- Unit & component tests for M1 Studio Shell, TitleBar, PanelRegistry, Inspector, BottomBin, and WorkspaceLayout.
 * Layer: tests/renderer  Rank: test  (TDD suite written before M1 shell implementation)
 * Invariant: Verifies all 11 core panels register, modes/tabs/theme/splitters work, and forced IPC error surfaces a non-blocking toast.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type {
  AppInfo,
  DisplayInfo,
  IpcResult,
  LibrarySettings,
  MachineSettings,
  OutputState,
  Settings,
  WindowsOpenState
} from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { ControlRoot } from '../../../src/renderer/views/control/ControlRoot';
import {
  ALL_PANEL_IDS,
  createPanelRegistry
} from '../../../src/renderer/views/control/panel-registry';
import { TitleBar } from '../../../src/renderer/views/control/TitleBar';

function installStudioMocks(): {
  minimizeWindow: ReturnType<typeof vi.fn<() => Promise<IpcResult<void>>>>;
  maximizeWindow: ReturnType<typeof vi.fn<() => Promise<IpcResult<void>>>>;
  closeWindow: ReturnType<typeof vi.fn<() => Promise<IpcResult<void>>>>;
  forceTestError: ReturnType<typeof vi.fn<() => Promise<IpcResult<void>>>>;
  logError: ReturnType<typeof vi.fn<(message: string, detail?: string) => Promise<IpcResult<void>>>>;
  saveMachineSettings: ReturnType<
    typeof vi.fn<(patch: Partial<MachineSettings>) => Promise<IpcResult<MachineSettings>>>
  >;
  saveLibrarySettings: ReturnType<
    typeof vi.fn<(patch: Partial<LibrarySettings>) => Promise<IpcResult<LibrarySettings>>>
  >;
} {
  const getAppInfo = vi.fn(async (): Promise<IpcResult<AppInfo>> => ({
    ok: true,
    data: {
      name: 'presenting-app',
      version: '0.1.0',
      platform: 'win32',
      appDataDir: '/tmp/app',
      libraryDir: '/tmp/lib'
    }
  }));
  const getSettings = vi.fn(async (): Promise<IpcResult<Settings>> => ({
    ok: true,
    data: {
      machine: {
        ...DEFAULT_MACHINE_FALLBACK,
        workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout }
      },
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
      data: { ...DEFAULT_LIBRARY_FALLBACK, ...patch }
    })
  );
  const broadcastOutput = vi.fn(async (state: OutputState): Promise<IpcResult<OutputState>> => ({
    ok: true,
    data: state
  }));
  const minimizeWindow = vi.fn(async (): Promise<IpcResult<void>> => ({ ok: true, data: undefined }));
  const maximizeWindow = vi.fn(async (): Promise<IpcResult<void>> => ({ ok: true, data: undefined }));
  const closeWindow = vi.fn(async (): Promise<IpcResult<void>> => ({ ok: true, data: undefined }));
  const forceTestError = vi.fn(async (): Promise<IpcResult<void>> => ({
    ok: false,
    error: { code: 'INTERNAL', message: 'Forced IPC test failure', detail: 'm1-probe' }
  }));
  const logError = vi.fn(async (): Promise<IpcResult<void>> => ({ ok: true, data: undefined }));

  const bridge: Partial<PresenterBridge> = {
    getAppInfo,
    getSettings,
    saveMachineSettings,
    saveLibrarySettings,
    broadcastOutput,
    minimizeWindow,
    maximizeWindow,
    closeWindow,
    forceTestError,
    logError
  };

  Object.defineProperty(window, 'presenter', {
    value: bridge,
    configurable: true,
    writable: true
  });

  return {
    minimizeWindow,
    maximizeWindow,
    closeWindow,
    forceTestError,
    logError,
    saveMachineSettings,
    saveLibrarySettings
  };
}

describe('M1 Studio Shell & PanelRegistry', () => {
  let mocks: ReturnType<typeof installStudioMocks>;

  beforeEach(() => {
    mocks = installStudioMocks();
    document.documentElement.dataset.theme = 'dark';
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('registers_all_11_core_panels_in_PanelRegistry', () => {
    const registry = createPanelRegistry(
      ALL_PANEL_IDS.map((id) => ({
        id,
        title: id.toUpperCase(),
        defaultZone:
          id === 'service'
            ? 'left'
            : id === 'slides'
              ? 'center'
              : id === 'preview'
                ? 'right-top'
                : id === 'inspector'
                  ? 'right-bottom'
                  : 'bottom-bin',
        render: () => <div data-testid={`panel-${id}`}>{id}</div>
      }))
    );

    expect(ALL_PANEL_IDS).toHaveLength(11);
    expect(ALL_PANEL_IDS).not.toContain('library');
    expect(registry.hasAllCorePanels()).toBe(true);
    expect(registry.list()).toHaveLength(11);
    expect(registry.listByZone('bottom-bin').map((p) => p.id)).toEqual([
      'songs',
      'presentations',
      'media',
      'bible',
      'audio',
      'templates',
      'timers'
    ]);
    expect(registry.get('slides')?.title).toBe('SLIDES');
  });

  it('renders_ControlRoot_with_studio_workspace_menubar_and_last_shortcut', async () => {
    render(<ControlRoot lastShortcut="F5" />);

    expect(screen.getByTestId('studio-workspace')).toBeInTheDocument();
    expect(screen.getByTestId('last-shortcut')).toHaveTextContent('F5');

    for (const menu_label of ['File', 'Edit', 'View', 'Presentation', 'Window', 'Help']) {
      expect(screen.getByRole('menuitem', { name: menu_label })).toBeInTheDocument();
    }

    await waitFor(() => {
      expect(useSettingsStore.getState().loaded).toBe(true);
    });
  });

  it('switches_studio_modes_between_Show_Edit_and_Stage', async () => {
    const user = userEvent.setup();
    render(<ControlRoot />);

    await user.click(screen.getByRole('tab', { name: 'Edit' }));
    expect(useControlStore.getState().mode).toBe('edit');
    expect(screen.getByTestId('mode-view-edit')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Stage' }));
    expect(useControlStore.getState().mode).toBe('stage');
    expect(screen.getByTestId('mode-view-stage')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Show' }));
    expect(useControlStore.getState().mode).toBe('show');
    expect(screen.getByTestId('studio-workspace')).toBeInTheDocument();
  });

  it('switches_InspectorPanel_tabs_between_Groups_Metadata_and_Overlays', async () => {
    const user = userEvent.setup();
    render(<ControlRoot />);

    expect(screen.getByTestId('inspector-panel-groups')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Metadata' }));
    expect(useControlStore.getState().inspectorTab).toBe('metadata');
    expect(screen.getByTestId('inspector-panel-metadata')).toBeInTheDocument();
    expect(screen.queryByTestId('inspector-panel-groups')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Overlays' }));
    expect(useControlStore.getState().inspectorTab).toBe('overlays');
    expect(screen.getByTestId('inspector-panel-overlays')).toBeInTheDocument();
  });

  it('switches_BottomBin_tabs_and_collapses_expands_with_toggle_button', async () => {
    const user = userEvent.setup();
    render(<ControlRoot />);

    const bin = screen.getByTestId('bottom-bin');
    expect(bin).toHaveAttribute('data-collapsed', 'false');
    expect(screen.getByTestId('bottom-panel-songs')).toBeInTheDocument();
    expect(
      within(bin)
        .getAllByRole('tab')
        .map((tab) => tab.textContent)
    ).toEqual(['Songs', 'Presentations', 'Media', 'Bible', 'Audio', 'Templates', 'Timers']);

    await user.click(screen.getByRole('tab', { name: 'Presentations' }));
    expect(screen.getByTestId('bottom-panel-presentations')).toHaveTextContent(
      'No presentations yet'
    );

    await user.click(screen.getByRole('tab', { name: 'Media' }));
    expect(screen.getByTestId('bottom-panel-media')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Bible' }));
    expect(useSettingsStore.getState().machine.workspaceLayout.activeBottomTab).toBe('bible');
    expect(screen.getByTestId('bottom-panel-bible')).toBeInTheDocument();

    await user.click(screen.getByTestId('bottom-bin-toggle'));
    expect(useSettingsStore.getState().machine.workspaceLayout.bottomBinCollapsed).toBe(true);
    expect(screen.getByTestId('bottom-bin')).toHaveAttribute('data-collapsed', 'true');

    await user.click(screen.getByTestId('bottom-bin-toggle'));
    expect(useSettingsStore.getState().machine.workspaceLayout.bottomBinCollapsed).toBe(false);
    expect(screen.getByTestId('bottom-panel-bible')).toBeInTheDocument();
  });

  it('mounts_v2_layout_with_full_height_ServicePanel_top_left_and_full_width_BottomBin', () => {
    render(<ControlRoot />);

    const workspace = screen.getByTestId('studio-workspace');
    const top_row = screen.getByTestId('studio-top-row');
    const bottom_bin = screen.getByTestId('bottom-bin');

    // BottomBin sits under the whole top row as a direct workspace child, never inside the center column.
    expect(top_row.parentElement).toBe(workspace);
    expect(bottom_bin.parentElement).toBe(workspace);
    expect(top_row.contains(bottom_bin)).toBe(false);

    // Left column holds only the Service Plan (first column of the top row); no Library/Service splitter remains.
    const left_column = screen.getByTestId('studio-left-column');
    expect(top_row.firstElementChild).toBe(left_column);
    expect(left_column.contains(screen.getByTestId('panel-service'))).toBe(true);
    expect(left_column.contains(screen.getByTestId('bottom-panel-songs'))).toBe(false);
    expect(
      screen.queryByRole('separator', { name: 'Resize Library and Service panels' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('separator', { name: 'Resize Bottom Bin' })).toBeInTheDocument();
  });

  it('renders_TitleBar_macOS_inset_vs_Windows_window_buttons', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<TitleBar platformOverride="darwin" />);

    expect(screen.getByTestId('macos-traffic-inset')).toBeInTheDocument();
    expect(screen.queryByTestId('win-min')).not.toBeInTheDocument();
    expect(screen.queryByTestId('win-max')).not.toBeInTheDocument();
    expect(screen.queryByTestId('win-close')).not.toBeInTheDocument();

    rerender(<TitleBar platformOverride="win32" />);
    expect(screen.queryByTestId('macos-traffic-inset')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('win-min'));
    await user.click(screen.getByTestId('win-max'));
    await user.click(screen.getByTestId('win-close'));
    expect(mocks.minimizeWindow).toHaveBeenCalledTimes(1);
    expect(mocks.maximizeWindow).toHaveBeenCalledTimes(1);
    expect(mocks.closeWindow).toHaveBeenCalledTimes(1);
  });

  it('toggles_document_theme_via_TitleBar_button_and_persists_setting', async () => {
    const user = userEvent.setup();
    render(<ControlRoot />);

    expect(document.documentElement.dataset.theme).toBe('dark');
    await user.click(screen.getByTestId('theme-toggle'));

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(mocks.saveLibrarySettings).toHaveBeenCalledWith({ theme: 'light' });
  });

  it('triggers_forced_IPC_error_and_displays_non_blocking_alert_toast', async () => {
    render(<ControlRoot />);

    await useControlStore.getState().triggerForcedIpcError();

    const alert_toast = await screen.findByRole('alert');
    expect(alert_toast).toHaveTextContent('Forced IPC test failure');
    expect(mocks.logError).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('studio-workspace')).toBeInTheDocument();
  });

  it('updates_workspace_column_width_via_splitter_keyboard_adjustment', () => {
    render(<ControlRoot />);

    const left_splitter = screen.getByRole('separator', { name: 'Resize Left sidebar' });
    fireEvent.keyDown(left_splitter, { key: 'ArrowRight' });

    expect(useSettingsStore.getState().machine.workspaceLayout.leftColumnWidthPx).toBeGreaterThan(
      DEFAULT_MACHINE_FALLBACK.workspaceLayout.leftColumnWidthPx
    );
  });

  it('handles_F2_F4_and_Ctrl_J_shortcuts_outside_text_inputs_only', () => {
    render(<ControlRoot />);

    const output_btn = screen.getByRole('button', { name: 'Output' });
    const stage_btn = screen.getByRole('button', { name: 'Stage' });
    const confidence_btn = screen.getByRole('button', { name: 'Confidence' });
    const bottom_bin = screen.getByTestId('bottom-bin');
    const search_input = screen.getByTestId('library-search-input');

    // Inside editable input, shortcuts must be suppressed
    fireEvent.keyDown(search_input, { key: 'F2' });
    fireEvent.keyDown(search_input, { key: 'j', ctrlKey: true });
    expect(output_btn).toHaveAttribute('aria-pressed', 'false');
    expect(bottom_bin).toHaveAttribute('data-collapsed', 'false');

    // Globally outside inputs, F2-F4 and Ctrl+J dispatch immediately
    fireEvent.keyDown(window, { key: 'F2' });
    fireEvent.keyDown(window, { key: 'F3' });
    fireEvent.keyDown(window, { key: 'F4' });
    fireEvent.keyDown(window, { key: 'j', ctrlKey: true });

    expect(output_btn).toHaveAttribute('aria-pressed', 'true');
    expect(stage_btn).toHaveAttribute('aria-pressed', 'true');
    expect(confidence_btn).toHaveAttribute('aria-pressed', 'true');
    expect(bottom_bin).toHaveAttribute('data-collapsed', 'true');
  });

  it('steps_slides_with_ArrowRight_and_ArrowLeft_and_suppresses_in_inputs_and_splitters', () => {
    render(<ControlRoot />);

    const search_input = screen.getByTestId('library-search-input');
    const left_splitter = screen.getByRole('separator', { name: 'Resize Left sidebar' });

    // Arrow keys inside editable input or role="separator" must not step live slides
    fireEvent.keyDown(search_input, { key: 'ArrowRight' });
    fireEvent.keyDown(left_splitter, { key: 'ArrowRight' });
    expect(useControlStore.getState().activeSlideIndex).toBeNull();

    // Global ArrowRight presents first slide (0), next ArrowRight steps to (1), ArrowLeft steps back to (0)
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(useControlStore.getState().activeSlideIndex).toBe(0);

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(useControlStore.getState().activeSlideIndex).toBe(1);

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(useControlStore.getState().activeSlideIndex).toBe(0);
  });

  it('advances_slide_with_Space_including_from_focused_slide_card_and_suppresses_in_inputs_and_buttons', () => {
    render(<ControlRoot />);

    const search_input = screen.getByTestId('library-search-input');
    const output_btn = screen.getByRole('button', { name: 'Output' });
    const slide_card_0 = screen.getByTestId('slide-card-0');

    // Space inside search input or explicit button must not advance slides
    fireEvent.keyDown(search_input, { key: ' ', code: 'Space' });
    fireEvent.keyDown(output_btn, { key: ' ', code: 'Space' });
    expect(useControlStore.getState().activeSlideIndex).toBeNull();

    // Global Space advances from null -> 0
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(useControlStore.getState().activeSlideIndex).toBe(0);

    // Space from a focused slide card advances 0 -> 1 rather than re-presenting 0
    slide_card_0.focus();
    fireEvent.keyDown(slide_card_0, { key: ' ', code: 'Space' });
    expect(useControlStore.getState().activeSlideIndex).toBe(1);
  });

  it('ignores_key_repeat_and_blurs_mouse_clicked_buttons_so_Space_advances_Next', async () => {
    const user = userEvent.setup();
    render(<ControlRoot />);

    // Auto-repeat keydown events must be ignored
    fireEvent.keyDown(window, { key: ' ', code: 'Space', repeat: true });
    fireEvent.keyDown(window, { key: 'ArrowRight', repeat: true });
    expect(useControlStore.getState().activeSlideIndex).toBeNull();

    // Present slide 0, mouse-click Prev/Next/Clear/List tab, then press Space -> must step Next, not re-click button
    useControlStore.getState().presentSlideAt(1);
    const prev_btn = screen.getByRole('button', { name: 'Prev' });
    await user.click(prev_btn);
    expect(useControlStore.getState().activeSlideIndex).toBe(0);
    expect(document.activeElement).not.toBe(prev_btn);

    await user.keyboard(' ');
    expect(useControlStore.getState().activeSlideIndex).toBe(1);

    const list_tab = screen.getByRole('tab', { name: 'List' });
    await user.click(list_tab);
    expect(document.activeElement).not.toBe(list_tab);

    await user.keyboard(' ');
    expect(useControlStore.getState().activeSlideIndex).toBe(2);
  });

  it('syncs_output_toggle_from_windows_state_push_and_switches_output_display_via_Window_menu', async () => {
    const user = userEvent.setup();
    const displays: DisplayInfo[] = [
      {
        id: '1',
        label: 'Built-in (1920×1080) — Primary',
        bounds: { x: 0, y: 0, width: 1920, height: 1080 },
        workArea: { x: 0, y: 0, width: 1920, height: 1040 },
        isPrimary: true
      },
      {
        id: '2',
        label: 'Projector (1920×1080)',
        bounds: { x: 1920, y: 0, width: 1920, height: 1080 },
        workArea: { x: 1920, y: 0, width: 1920, height: 1080 },
        isPrimary: false
      }
    ];
    const listener_ref: { current: ((state: Partial<WindowsOpenState>) => void) | null } = {
      current: null
    };
    const listDisplays = vi.fn(async (): Promise<IpcResult<DisplayInfo[]>> => ({
      ok: true,
      data: displays
    }));
    const setOutputDisplay = vi.fn(
      async (display_id: string | null): Promise<IpcResult<MachineSettings>> => ({
        ok: true,
        data: { ...DEFAULT_MACHINE_FALLBACK, outputMonitor: display_id }
      })
    );
    const onWindowsState = vi.fn((listener: (state: Partial<WindowsOpenState>) => void) => {
      listener_ref.current = listener;
      return () => {
        listener_ref.current = null;
      };
    });
    Object.assign(window.presenter as unknown as Partial<PresenterBridge>, {
      listDisplays,
      setOutputDisplay,
      onWindowsState
    });

    render(<ControlRoot />);

    await waitFor(() => {
      expect(useControlStore.getState().displays).toEqual(displays);
    });
    expect(onWindowsState).toHaveBeenCalledTimes(1);

    // Pushing windows:state from main updates the TitleBar Output button state.
    const output_btn = screen.getByRole('button', { name: 'Output' });
    expect(output_btn).toHaveAttribute('aria-pressed', 'false');
    listener_ref.current?.({ output: true });
    await waitFor(() => {
      expect(output_btn).toHaveAttribute('aria-pressed', 'true');
    });
    listener_ref.current?.({ output: false });
    await waitFor(() => {
      expect(output_btn).toHaveAttribute('aria-pressed', 'false');
    });

    // Open Window ▸ Output Display ▸ and choose the secondary Projector display.
    await user.click(screen.getByRole('menuitem', { name: 'Window' }));
    const output_display_trigger = await screen.findByRole('menuitem', { name: 'Output Display' });
    output_display_trigger.focus();
    await user.keyboard('{ArrowRight}');
    const projector_radio = await screen.findByRole('menuitemradio', {
      name: 'Projector (1920×1080)'
    });
    await user.click(projector_radio);

    await waitFor(() => {
      expect(setOutputDisplay).toHaveBeenCalledWith('2');
    });
    expect(useSettingsStore.getState().machine.outputMonitor).toBe('2');
  });
});

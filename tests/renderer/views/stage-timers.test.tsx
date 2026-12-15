/**
 * tests/renderer/views/stage-timers -- Component tests for M10 Bottom Bin TimersTab, TopBar StageMode, and keyboard timer shortcuts.
 * Layer: tests/renderer  Rank: test  (renders ControlRoot with mocked PresenterBridge in jsdom + RTL)
 * Invariant: TimersTab & StageMode compose views/ui primitives, sync OutputState.timers and OutputState.stageLayout, and gate Delete Layout with danger confirmation.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import { DEFAULT_STAGE_LAYOUT } from '../../../src/shared/types';
import type {
  IpcResult,
  LibrarySettings,
  MachineSettings,
  OutputState,
  Settings,
  StageLayout,
  StageLayoutListResult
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

const SECOND_STAGE_LAYOUT: StageLayout = {
  schemaVersion: 1,
  id: 'worship-band',
  name: 'Worship Band',
  items: [
    { id: 'st-current', kind: 'current', label: 'CURRENT', x: 0.03, y: 0.05, w: 0.94, h: 0.56 },
    { id: 'st-countdown', kind: 'countdown', label: 'COUNTDOWN', x: 0.03, y: 0.65, w: 0.45, h: 0.3 },
    { id: 'st-clock', kind: 'clock', label: 'CLOCK', x: 0.52, y: 0.65, w: 0.45, h: 0.3 }
  ]
};

function cloneStageLayout(layout: StageLayout): StageLayout {
  return {
    ...layout,
    items: layout.items.map((item) => ({
      ...item,
      ...(item.style ? { style: { ...item.style } } : {})
    }))
  };
}

function installStageTimerMocks() {
  let stored_layouts: StageLayout[] = [
    cloneStageLayout(DEFAULT_STAGE_LAYOUT),
    cloneStageLayout(SECOND_STAGE_LAYOUT)
  ];
  let library_state: LibrarySettings = {
    ...DEFAULT_LIBRARY_FALLBACK,
    defaultTemplates: { ...DEFAULT_LIBRARY_FALLBACK.defaultTemplates }
  };
  let machine_state: MachineSettings = {
    ...DEFAULT_MACHINE_FALLBACK,
    remote: { ...DEFAULT_MACHINE_FALLBACK.remote },
    workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout }
  };

  const listStageLayouts = vi.fn(
    async (): Promise<IpcResult<StageLayoutListResult>> => ({
      ok: true,
      data: { layouts: stored_layouts.map(cloneStageLayout), corrupt: [] }
    })
  );
  const saveStageLayout = vi.fn(async (layout: StageLayout): Promise<IpcResult<StageLayout>> => {
    const saved = cloneStageLayout(layout);
    stored_layouts = stored_layouts.some((item) => item.id === saved.id)
      ? stored_layouts.map((item) => (item.id === saved.id ? saved : item))
      : [...stored_layouts, saved];
    return { ok: true, data: saved };
  });
  const duplicateStageLayout = vi.fn(async (id: string): Promise<IpcResult<StageLayout>> => {
    const src = stored_layouts.find((item) => item.id === id) ?? stored_layouts[0];
    const copy: StageLayout = {
      ...cloneStageLayout(src),
      id: `${src.id}-copy`,
      name: `${src.name} (Copy)`
    };
    stored_layouts = [...stored_layouts, copy];
    return { ok: true, data: copy };
  });
  const deleteStageLayout = vi.fn(async (id: string): Promise<IpcResult<void>> => {
    stored_layouts = stored_layouts.filter((item) => item.id !== id);
    return { ok: true, data: undefined };
  });

  const bridge: Partial<PresenterBridge> = {
    getSettings: vi.fn(
      async (): Promise<IpcResult<Settings>> => ({
        ok: true,
        data: { machine: machine_state, library: library_state }
      })
    ),
    saveLibrarySettings: vi.fn(
      async (patch: Partial<LibrarySettings>): Promise<IpcResult<LibrarySettings>> => {
        library_state = { ...library_state, ...patch };
        return { ok: true, data: library_state };
      }
    ),
    saveMachineSettings: vi.fn(
      async (patch: Partial<MachineSettings>): Promise<IpcResult<MachineSettings>> => {
        machine_state = { ...machine_state, ...patch };
        return { ok: true, data: machine_state };
      }
    ),
    listStageLayouts,
    saveStageLayout,
    duplicateStageLayout,
    deleteStageLayout,
    broadcastOutput: vi.fn(
      async (state: OutputState): Promise<IpcResult<OutputState>> => ({ ok: true, data: state })
    ),
    logError: vi.fn(async () => ({ ok: true as const, data: undefined }))
  };

  Object.defineProperty(window, 'presenter', {
    value: bridge,
    configurable: true,
    writable: true
  });
  return { listStageLayouts, saveStageLayout, duplicateStageLayout, deleteStageLayout };
}

describe('M10 TimersTab & StageMode', () => {
  let mocks: ReturnType<typeof installStageTimerMocks>;

  beforeEach(() => {
    mocks = installStageTimerMocks();
    useControlStore.getState().reset();
    useOutputStore.getState().resetOutput();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useHistoryStore.getState().reset();
  });

  it('drives_all_4_timers_nudges_output_routing_and_Ctrl_F5_shortcuts_in_TimersTab', async () => {
    const user = userEvent.setup();
    render(<ControlRoot />);

    await waitFor(() => {
      expect(mocks.listStageLayouts).toHaveBeenCalled();
    });

    // Open Bottom Bin -> Timers tab.
    const bottom_bin = screen.getByTestId('bottom-bin');
    await user.click(within(bottom_bin).getByRole('tab', { name: 'Timers' }));

    const timers_panel = await screen.findByTestId('bottom-panel-timers');
    expect(within(timers_panel).getByTestId('timer-row-timer-countdown')).toBeInTheDocument();
    expect(within(timers_panel).getByTestId('timer-row-timer-countdown-to')).toBeInTheDocument();
    expect(within(timers_panel).getByTestId('timer-row-timer-elapsed')).toBeInTheDocument();
    expect(within(timers_panel).getByTestId('timer-row-timer-clock')).toBeInTheDocument();
    expect(screen.getByTestId('timer-value-timer-countdown')).toHaveTextContent('05:00');

    // Nudge +1m and +5m, then -1m -> 05:00 + 1 + 5 - 1 = 10:00.
    await user.click(screen.getByTestId('timers-nudge-plus-1m'));
    await user.click(screen.getByTestId('timers-nudge-plus-5m'));
    await user.click(screen.getByTestId('timers-nudge-minus-1m'));
    expect(screen.getByTestId('timer-value-timer-countdown')).toHaveTextContent('10:00');

    // Toggle Out routing -> OutputState.timers reflects showOnOutput and Preview renders countdown overlay.
    await user.click(screen.getByTestId('timers-adjust-out'));
    expect(
      useOutputStore.getState().outputState.timers.find((t) => t.id === 'timer-countdown')
        ?.showOnOutput
    ).toBe(true);
    expect(screen.getByTestId('output-timer-timer-countdown')).toHaveTextContent('10:00');

    // Toggle Overrun flag and check OutputState.
    await user.click(screen.getByTestId('timers-adjust-overrun'));
    expect(
      useOutputStore.getState().outputState.timers.find((t) => t.id === 'timer-countdown')
        ?.allowOverrun
    ).toBe(true);

    // Ctrl+F5 starts the countdown; Ctrl+Shift+F5 resets it back to idle.
    fireEvent.keyDown(window, { key: 'F5', ctrlKey: true });
    expect(
      useOutputStore.getState().outputState.timers.find((t) => t.id === 'timer-countdown')?.status
    ).toBe('running');

    fireEvent.keyDown(window, { key: 'F5', ctrlKey: true, shiftKey: true });
    expect(
      useOutputStore.getState().outputState.timers.find((t) => t.id === 'timer-countdown')?.status
    ).toBe('idle');

    // Hide clears both showOnOutput and showOnStage.
    await user.click(screen.getByTestId('timers-adjust-hide'));
    const hidden_timer = useOutputStore
      .getState()
      .outputState.timers.find((t) => t.id === 'timer-countdown');
    expect(hidden_timer?.showOnOutput).toBe(false);
    expect(hidden_timer?.showOnStage).toBe(false);

    // Select Sermon (elapsed), set 01:00 threshold, nudge +1m and start -> turns red & blinks.
    await user.click(screen.getByTestId('timer-row-timer-elapsed'));
    const threshold_input = await screen.findByTestId('timers-threshold-input');
    await user.type(threshold_input, '01:00{Enter}');
    expect(
      useOutputStore.getState().outputState.timers.find((t) => t.id === 'timer-elapsed')
        ?.elapsedThresholdMs
    ).toBe(60_000);
    await user.click(screen.getByTestId('timers-nudge-plus-1m'));
    await user.click(screen.getByTestId('timers-adjust-start-pause'));
    expect(screen.getByTestId('timer-value-timer-elapsed')).toHaveAttribute('data-overrun', 'true');
    expect(screen.getByTestId('timer-value-timer-elapsed')).toHaveAttribute('data-blinking', 'true');

    // Select System Clock and switch between 24h and 12h formats -> updates OutputState.timers.
    await user.click(screen.getByTestId('timer-row-timer-clock'));
    await user.click(screen.getByTestId('timers-clock-format-24h'));
    expect(
      useOutputStore.getState().outputState.timers.find((t) => t.id === 'timer-clock')?.clockFormat
    ).toBe('24h');
    expect(screen.getByTestId('timer-value-timer-clock').textContent).toMatch(
      /^\d{2}[:.]\d{2}[:.]\d{2}$/
    );

    await user.click(screen.getByTestId('timers-clock-format-12h'));
    expect(
      useOutputStore.getState().outputState.timers.find((t) => t.id === 'timer-clock')?.clockFormat
    ).toBe('12h');
    expect(screen.getByTestId('timer-value-timer-clock').textContent).toMatch(/(am|pm)/i);
  });

  it('renames_a_timer_by_double_click_and_context_menu_and_saves_the_name', async () => {
    const user = userEvent.setup();
    render(<ControlRoot />);
    await waitFor(() => {
      expect(mocks.listStageLayouts).toHaveBeenCalled();
    });
    await user.click(within(screen.getByTestId('bottom-bin')).getByRole('tab', { name: 'Timers' }));
    await screen.findByTestId('bottom-panel-timers');
    const labelOf = (id: string) =>
      useOutputStore.getState().outputState.timers.find((t) => t.id === id)?.label;

    // Double-click the name, type, Enter.
    await user.dblClick(within(screen.getByTestId('timer-row-timer-elapsed')).getByText('Sermon'));
    const input = screen.getByTestId('timer-rename-timer-elapsed');
    await user.clear(input);
    await user.type(input, 'Message{Enter}');
    expect(labelOf('timer-elapsed')).toBe('Message');
    await waitFor(() => {
      expect(useSettingsStore.getState().library.timerNames).toEqual({
        'timer-elapsed': 'Message'
      });
    });

    // Right-click -> Rename..., Escape keeps the old name.
    fireEvent.contextMenu(screen.getByTestId('timer-row-timer-clock'));
    await user.click(await screen.findByRole('menuitem', { name: /Rename/ }));
    await user.type(screen.getByTestId('timer-rename-timer-clock'), 'zzz{Escape}');
    expect(labelOf('timer-clock')).toBe('System Clock');

    // An empty name restores the default.
    await user.dblClick(within(screen.getByTestId('timer-row-timer-elapsed')).getByText('Message'));
    await user.clear(screen.getByTestId('timer-rename-timer-elapsed'));
    await user.keyboard('{Enter}');
    expect(labelOf('timer-elapsed')).toBe('Sermon');
    await waitFor(() => {
      expect(useSettingsStore.getState().library.timerNames).toEqual({});
    });
  });

  it('applies_saved_timer_names_at_startup', async () => {
    await window.presenter.saveLibrarySettings({ timerNames: { 'timer-countdown': 'Doors Open' } });
    await useControlStore.getState().initializeStudio();
    expect(useControlStore.getState().timers[0].label).toBe('Doors Open');
    expect(useOutputStore.getState().outputState.timers[0].label).toBe('Doors Open');
  });

  it('edits_stage_layout_items_supports_undo_redo_saves_to_OutputState_and_confirms_layout_delete', async () => {
    const user = userEvent.setup();
    render(<ControlRoot />);

    await waitFor(() => {
      expect(mocks.listStageLayouts).toHaveBeenCalled();
    });

    // Switch TopBar to Stage mode.
    await user.click(screen.getByRole('tab', { name: 'Stage' }));
    await screen.findByTestId('stage-mode-root');

    // Add Custom Text item from the palette, edit its text, and test Undo/Redo.
    await user.click(screen.getByTestId('stage-palette-text'));
    const custom_text_input = await screen.findByLabelText('Custom Text');
    await user.clear(custom_text_input);
    await user.type(custom_text_input, 'WELCOME BAND');
    expect(screen.getByTestId('stage-layout-canvas')).toHaveTextContent('WELCOME BAND');

    // Ctrl+Z undoes the last text edit; Ctrl+Shift+Z redoes it.
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    await waitFor(() => {
      expect(screen.getByTestId('stage-layout-canvas')).not.toHaveTextContent('WELCOME BAND');
    });
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
    await waitFor(() => {
      expect(screen.getByTestId('stage-layout-canvas')).toHaveTextContent('WELCOME BAND');
    });

    // Quick preset 10:00 + Start button in Countdown bar updates OutputState.timers.
    await user.click(screen.getByTestId('stage-preset-10m'));
    expect(screen.getByTestId('stage-countdown-remaining')).toHaveTextContent('10:00');
    await user.click(screen.getByTestId('stage-countdown-toggle'));
    expect(
      useOutputStore.getState().outputState.timers.find((t) => t.id === 'timer-countdown')?.status
    ).toBe('running');

    // Save Layout persists through IPC and pushes OutputState.stageLayout immediately.
    await user.click(screen.getByTestId('stage-save-layout'));
    await waitFor(() => {
      expect(mocks.saveStageLayout).toHaveBeenCalledTimes(1);
    });
    expect(
      useOutputStore
        .getState()
        .outputState.stageLayout?.items.some((item) => item.text === 'WELCOME BAND')
    ).toBe(true);

    // Delete Layout triggers ConfirmDangerModal: cancel aborts, confirm deletes.
    await user.click(screen.getByTestId('stage-layout-delete'));
    await screen.findByTestId('confirm-danger-modal');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mocks.deleteStageLayout).not.toHaveBeenCalled();

    await user.click(screen.getByTestId('stage-layout-delete'));
    await screen.findByTestId('confirm-danger-modal');
    await user.click(screen.getByTestId('confirm-danger-accept'));
    await waitFor(() => {
      expect(mocks.deleteStageLayout).toHaveBeenCalledWith('default-stage');
    });
  });
});

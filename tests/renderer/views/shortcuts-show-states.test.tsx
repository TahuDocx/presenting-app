/**
 * tests/renderer/views/shortcuts-show-states -- Component tests for M6 rebindable shortcuts, Shortcut Recorder, and show-state menus.
 * Layer: tests/renderer  Rank: test  (ControlRoot dispatcher, ShortcutsModal, TitleBar Presentation menu, logo media actions)
 * Invariant: The global dispatcher follows the stored keymap, never fires while typing or recording, and show states toggle.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import { createDefaultShortcutsConfig } from '../../../src/shared/shortcuts';
import type {
  IpcResult,
  LibrarySettings,
  MachineSettings,
  OutputState,
  Settings,
  ShortcutArrowPreset,
  ShortcutsConfig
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

beforeAll(() => {
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false;
  }
  if (!Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = () => {};
  }
  if (!Element.prototype.releasePointerCapture) {
    Element.prototype.releasePointerCapture = () => {};
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
  }
});

function installM6Mocks(stored: ShortcutsConfig) {
  const saveShortcuts = vi.fn(
    async (config: ShortcutsConfig): Promise<IpcResult<ShortcutsConfig>> => ({
      ok: true,
      data: config
    })
  );
  const saveLibrarySettings = vi.fn(
    async (patch: Partial<LibrarySettings>): Promise<IpcResult<LibrarySettings>> => ({
      ok: true,
      data: { ...DEFAULT_LIBRARY_FALLBACK, ...patch }
    })
  );
  const bridge: Partial<PresenterBridge> = {
    getSettings: vi.fn(async (): Promise<IpcResult<Settings>> => ({
      ok: true,
      data: {
        machine: {
          ...DEFAULT_MACHINE_FALLBACK,
          workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout }
        },
        library: { ...DEFAULT_LIBRARY_FALLBACK, logoMedia: 'media://logo.png' }
      }
    })),
    saveMachineSettings: vi.fn(
      async (patch: Partial<MachineSettings>): Promise<IpcResult<MachineSettings>> => ({
        ok: true,
        data: {
          ...DEFAULT_MACHINE_FALLBACK,
          ...patch,
          workspaceLayout: {
            ...DEFAULT_MACHINE_FALLBACK.workspaceLayout,
            ...(patch.workspaceLayout ?? {})
          }
        }
      })
    ),
    saveLibrarySettings,
    broadcastOutput: vi.fn(async (state: OutputState): Promise<IpcResult<OutputState>> => ({
      ok: true,
      data: state
    })),
    logError: vi.fn(async (): Promise<IpcResult<void>> => ({ ok: true, data: undefined })),
    getShortcuts: vi.fn(async (): Promise<IpcResult<ShortcutsConfig>> => ({
      ok: true,
      data: stored
    })),
    saveShortcuts,
    resetShortcuts: vi.fn(
      async (preset?: ShortcutArrowPreset): Promise<IpcResult<ShortcutsConfig>> => ({
        ok: true,
        data: createDefaultShortcutsConfig(preset ?? 'leftRight')
      })
    )
  };
  Object.defineProperty(window, 'presenter', { value: bridge, configurable: true, writable: true });
  return { saveShortcuts, saveLibrarySettings };
}

async function renderStudio(stored: ShortcutsConfig = createDefaultShortcutsConfig('leftRight')) {
  const mocks = installM6Mocks(stored);
  render(<ControlRoot />);
  await waitFor(() => expect(useSettingsStore.getState().loaded).toBe(true));
  await waitFor(() => expect(useControlStore.getState().shortcuts).toEqual(stored));
  return mocks;
}

function showState(): OutputState['showState'] {
  return useOutputStore.getState().outputState.showState;
}

describe('M6 shortcuts & show states (views)', () => {
  beforeEach(() => {
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('dispatches_default_show_state_section_and_group_shortcuts_but_never_inside_inputs', async () => {
    await renderStudio();

    fireEvent.keyDown(screen.getByTestId('library-search-input'), {
      key: 'b',
      code: 'KeyB',
      ctrlKey: true
    });
    expect(showState()).toBe('program');

    fireEvent.keyDown(window, { key: 'b', code: 'KeyB', ctrlKey: true });
    expect(showState()).toBe('black');
    fireEvent.keyDown(window, { key: 'l', code: 'KeyL', ctrlKey: true });
    expect(showState()).toBe('logo');
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true });
    expect(showState()).toBe('program');
    expect(useOutputStore.getState().outputState.cleared.content).toBe(true);

    fireEvent.keyDown(window, { key: '3', code: 'Digit3' });
    expect(useControlStore.getState().activeSlideIndex).toBe(3);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    expect(useControlStore.getState().activeSlideIndex).toBe(3);
  });

  it('follows_the_stored_keymap_and_upDown_arrow_preset', async () => {
    const stored = createDefaultShortcutsConfig('upDown');
    stored.bindings.toggleBlack = ['Mod+Shift+X'];
    await renderStudio(stored);

    fireEvent.keyDown(window, { key: 'b', code: 'KeyB', ctrlKey: true });
    expect(showState()).toBe('program');
    fireEvent.keyDown(window, { key: 'X', code: 'KeyX', ctrlKey: true, shiftKey: true });
    expect(showState()).toBe('black');

    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(useControlStore.getState().activeSlideIndex).toBe(0);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(useControlStore.getState().activeSlideIndex).toBe(2);
  });

  it('records_removes_presets_and_resets_bindings_in_the_shortcut_recorder', async () => {
    const user = userEvent.setup();
    const { saveShortcuts } = await renderStudio();

    await user.click(screen.getByRole('menuitem', { name: 'Edit' }));
    await user.click(await screen.findByRole('menuitem', { name: /Keyboard Shortcuts/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Keyboard Shortcuts' });

    const black_row = within(dialog).getByTestId('shortcut-row-toggleBlack');
    expect(within(black_row).getByText('Ctrl+B')).toBeInTheDocument();

    await user.click(
      within(black_row).getByRole('button', { name: 'Add shortcut for Toggle Black' })
    );
    expect(document.querySelector('[data-shortcut-recording="true"]')).not.toBeNull();
    fireEvent.keyDown(window, { key: 'Shift' });
    fireEvent.keyDown(window, { key: 'X', code: 'KeyX', ctrlKey: true, shiftKey: true });

    await waitFor(() => expect(saveShortcuts).toHaveBeenCalledTimes(1));
    expect(document.querySelector('[data-shortcut-recording="true"]')).toBeNull();
    expect(useControlStore.getState().shortcuts.bindings.toggleBlack).toEqual([
      'Mod+B',
      'Mod+Shift+X'
    ]);
    expect(showState()).toBe('program');

    await user.click(within(black_row).getAllByRole('button', { name: 'Remove' })[0]);
    await waitFor(() =>
      expect(useControlStore.getState().shortcuts.bindings.toggleBlack).toEqual(['Mod+Shift+X'])
    );

    await user.click(within(dialog).getByRole('radio', { name: /Up \/ Down/ }));
    await waitFor(() => expect(useControlStore.getState().shortcuts.arrowPreset).toBe('upDown'));

    await user.click(within(dialog).getByRole('button', { name: 'Reset Defaults' }));
    await user.click(await screen.findByTestId('confirm-danger-accept'));
    await waitFor(() =>
      expect(useControlStore.getState().shortcuts).toEqual(
        createDefaultShortcutsConfig('leftRight')
      )
    );
  });

  it('escape_cancels_recording_without_closing_the_dialog_or_saving', async () => {
    const user = userEvent.setup();
    const { saveShortcuts } = await renderStudio();
    act(() => useControlStore.getState().setShortcutsModalOpen(true));
    const dialog = await screen.findByRole('dialog', { name: 'Keyboard Shortcuts' });

    await user.click(within(dialog).getByRole('button', { name: 'Add shortcut for Toggle Logo' }));
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });

    expect(document.querySelector('[data-shortcut-recording="true"]')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Keyboard Shortcuts' })).toBeInTheDocument();
    expect(saveShortcuts).not.toHaveBeenCalled();
  });

  it('presentation_menu_toggles_show_states_and_shows_live_bindings', async () => {
    const user = userEvent.setup();
    await renderStudio();

    await user.click(screen.getByRole('menuitem', { name: 'Presentation' }));
    const black_item = await screen.findByRole('menuitem', { name: /Black/ });
    expect(black_item).toHaveTextContent('Ctrl+B');
    await user.click(black_item);
    expect(showState()).toBe('black');

    await user.click(screen.getByRole('menuitem', { name: 'Presentation' }));
    await user.click(await screen.findByRole('menuitem', { name: /Black/ }));
    expect(showState()).toBe('program');
  });

  it('preview_context_menu_clears_logo_media', async () => {
    const { saveLibrarySettings } = await renderStudio();
    expect(useOutputStore.getState().outputState.logoMedia).toMatchObject({
      src: 'media://logo.png'
    });

    fireEvent.contextMenu(screen.getByTestId('preview-stage'));
    const menu = await screen.findByRole('menu');
    await userEvent.setup().click(within(menu).getByRole('menuitem', { name: 'Clear Logo Media' }));

    await waitFor(() => expect(saveLibrarySettings).toHaveBeenCalledWith({ logoMedia: null }));
    expect(useOutputStore.getState().outputState.logoMedia).toBeNull();
  });
});

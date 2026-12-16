/**
 * tests/renderer/views/slides-preview -- Component & store integration tests for M2 Slides Grid/List, Preview ContextMenu, Transport, Lock, Layer Clear, and Inspector.
 * Layer: tests/renderer  Rank: test  (TDD suite written before M2 implementation)
 * Invariant: Verifies zero raw HTML controls inside control panels, thin section color strips, ContextMenu actions, transport/lock, and live Inspector binding.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type {
  IpcResult,
  LibrarySettings,
  MachineSettings,
  OutputState,
  Settings
} from '../../../src/shared/types';
import { DEFAULT_DEMO_DECK, useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { ConfirmDangerModal } from '../../../src/renderer/views/control/ConfirmDangerModal';
import { InspectorPanel } from '../../../src/renderer/views/control/InspectorPanel';
import { PreviewPanel } from '../../../src/renderer/views/control/PreviewPanel';
import { SlidesPanel } from '../../../src/renderer/views/control/SlidesPanel';

beforeAll(() => {
  if (typeof Element !== 'undefined') {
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
  }
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
  }
});

function installM2Mocks(): {
  broadcastOutput: ReturnType<typeof vi.fn<(state: OutputState) => Promise<IpcResult<OutputState>>>>;
  saveLibrarySettings: ReturnType<
    typeof vi.fn<(patch: Partial<LibrarySettings>) => Promise<IpcResult<LibrarySettings>>>
  >;
} {
  const broadcastOutput = vi.fn(async (state: OutputState): Promise<IpcResult<OutputState>> => ({
    ok: true,
    data: state
  }));
  const saveLibrarySettings = vi.fn(
    async (patch: Partial<LibrarySettings>): Promise<IpcResult<LibrarySettings>> => ({
      ok: true,
      data: { ...DEFAULT_LIBRARY_FALLBACK, ...patch }
    })
  );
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

  const bridge: Partial<PresenterBridge> = {
    broadcastOutput,
    saveLibrarySettings,
    saveMachineSettings,
    getSettings
  };

  Object.defineProperty(window, 'presenter', {
    value: bridge,
    configurable: true,
    writable: true
  });

  return { broadcastOutput, saveLibrarySettings };
}

describe('M2 Slides Grid/List, Preview, Transport, Layer Clear & Inspector', () => {
  let mocks: ReturnType<typeof installM2Mocks>;

  beforeEach(() => {
    mocks = installM2Mocks();
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('renders_6_slide_thumbnails_with_thin_top_strip_mono_numbers_and_presents_on_click', async () => {
    const user = userEvent.setup();
    render(<SlidesPanel />);

    expect(screen.getByText(DEFAULT_DEMO_DECK.title)).toBeInTheDocument();

    for (let idx = 0; idx < 6; idx += 1) {
      const card = screen.getByTestId(`slide-card-${idx}`);
      expect(card).toBeInTheDocument();
      const strip = card.querySelector('.studio-slide-strip');
      expect(strip).not.toBeNull();
      const expected_num = String(idx + 1).padStart(2, '0');
      const num_el = within(card).getByText(expected_num);
      expect(num_el).toHaveClass('studio-mono');
    }

    const slide_two = screen.getByTestId('slide-card-1');
    const trigger = within(slide_two).getByRole('button');
    await user.click(trigger);

    expect(useControlStore.getState().activeSlideIndex).toBe(1);
    expect(useOutputStore.getState().outputState.content.lines).toEqual([
      'I once was lost, but now am found',
      'Was blind, but now I see'
    ]);
    expect(screen.getByTestId('slide-card-1')).toHaveAttribute('data-live', 'true');
    expect(within(screen.getByTestId('slide-card-1')).getByText('LIVE')).toBeInTheDocument();
    expect(mocks.broadcastOutput).toHaveBeenCalled();
  });

  it('switches_between_Grid_and_List_views_and_jumps_to_sections', async () => {
    const user = userEvent.setup();
    render(<SlidesPanel />);

    await user.click(screen.getByRole('tab', { name: 'List' }));
    expect(useControlStore.getState().viewMode).toBe('list');
    expect(screen.getByTestId('slide-row-0')).toBeInTheDocument();
    expect(screen.queryByTestId('slide-card-0')).not.toBeInTheDocument();

    // FigCraft List Mode: slides grouped into section cards with header, slide count, Key hint, and row line counts
    const verse1_group = screen.getByTestId('slide-group-0');
    expect(within(verse1_group).getByText('Verse 1')).toBeInTheDocument();
    expect(within(verse1_group).getByText('2 slides')).toBeInTheDocument();
    expect(within(verse1_group).getByText('Key 1')).toBeInTheDocument();
    expect(within(verse1_group).getAllByText('2 lines')).toHaveLength(2);
    expect(within(screen.getByTestId('slide-row-0')).queryByText('Verse 1')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Chorus' }));
    expect(useControlStore.getState().activeSlideIndex).toBe(2);
    expect(screen.getByTestId('slide-row-2')).toHaveAttribute('data-live', 'true');
    expect(within(screen.getByTestId('slide-row-2')).getByText('LIVE')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Grid' }));
    expect(screen.getByTestId('slide-card-2')).toHaveAttribute('data-live', 'true');
  });

  it('opens_Slide_Card_ContextMenu_to_present_duplicate_recolor_and_delete', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SlidesPanel />
        <ConfirmDangerModal />
      </>
    );

    const card_zero = screen.getByTestId('slide-card-0');
    fireEvent.contextMenu(card_zero);

    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: /Present Live/i })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /Duplicate Slide/i })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /Section Type/i })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /Delete Slide/i })).toBeInTheDocument();

    await user.click(within(menu).getByRole('menuitem', { name: /Duplicate Slide/i }));
    expect(screen.getByTestId('slide-card-6')).toBeInTheDocument();

    fireEvent.contextMenu(screen.getByTestId('slide-card-0'));
    const menu_recolor = await screen.findByRole('menu');
    const section_type_trigger = within(menu_recolor).getByRole('menuitem', {
      name: /Section Type/i
    });
    section_type_trigger.focus();
    await user.keyboard('{ArrowRight}');
    const chorus_item = await screen.findByRole('menuitem', { name: 'Chorus' });
    await user.click(chorus_item);

    expect(screen.getByTestId('slide-card-0')).toHaveAttribute('data-section-type', 'chorus');

    fireEvent.contextMenu(screen.getByTestId('slide-card-1'));
    const menu_delete = await screen.findByRole('menu');
    await user.click(within(menu_delete).getByRole('menuitem', { name: /Delete Slide/i }));
    await user.click(await screen.findByTestId('confirm-danger-accept'));
    expect(screen.queryByTestId('slide-card-6')).not.toBeInTheDocument();
  });

  it('opens_PreviewPanel_canvas_ContextMenu_and_controls_transport_and_Output_Lock', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SlidesPanel />
        <PreviewPanel />
      </>
    );

    const stage = screen.getByTestId('preview-stage');
    fireEvent.contextMenu(stage);

    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Clear Content' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Clear Background' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Clear All' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitemradio', { name: 'Black' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitemcheckbox', { name: 'Lock Output' })).toBeInTheDocument();

    await user.click(within(menu).getByRole('menuitemradio', { name: 'Black' }));
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    // Transport buttons advance through slides and groups while Black holds until toggled off
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(useControlStore.getState().activeSlideIndex).toBe(0);
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    await user.click(screen.getByRole('button', { name: 'Next Group' }));
    expect(useControlStore.getState().activeSlideIndex).toBe(2);
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    await user.click(screen.getByRole('button', { name: 'Prev' }));
    expect(useControlStore.getState().activeSlideIndex).toBe(1);
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    await user.click(within(screen.getByTestId('preview-states')).getByRole('button', { name: 'Black' }));
    expect(useOutputStore.getState().outputState.showState).toBe('program');

    // Output Lock blocks advancing and live presentation changes
    const lock_btn = screen.getByRole('button', { name: 'Output Lock (M2)' });
    // Padlock shows the state: open while the lock is off, closed while it is on.
    expect(lock_btn.querySelector('svg.tabler-icon-lock-open')).not.toBeNull();
    expect(lock_btn.querySelector('svg.tabler-icon-lock')).toBeNull();
    await user.click(lock_btn);
    expect(lock_btn).toHaveAttribute('aria-pressed', 'true');
    expect(lock_btn).toHaveAttribute('data-locked', 'true');
    expect(lock_btn.querySelector('svg.tabler-icon-lock')).not.toBeNull();
    expect(lock_btn.querySelector('svg.tabler-icon-lock-open')).toBeNull();
    expect(useControlStore.getState().outputLocked).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(useControlStore.getState().activeSlideIndex).toBe(1);

    // Unlock allows advancing again
    await user.click(lock_btn);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(useControlStore.getState().activeSlideIndex).toBe(2);
  });

  it('invokes_per_layer_clear_buttons_in_PreviewPanel_Row_3', async () => {
    const user = userEvent.setup();
    render(<PreviewPanel />);

    useOutputStore.getState().presentSlide({
      id: 'ag-v1-1',
      lines: ['Amazing grace how sweet the sound']
    });
    useOutputStore.getState().setBackground({ kind: 'image', src: 'media://bg.jpg' });
    useOutputStore.getState().setOutput({
      message: { text: 'Welcome', position: 'bottom', mode: 'static', visible: true },
      audio: { src: 'media://pad.mp3', status: 'playing', volume: 0.8 },
      timers: [{ id: 't1', kind: 'countdown', status: 'running', showOnOutput: true, showOnStage: true }]
    });

    const clear_row = screen.getByTestId('preview-layer-clear-row');
    await user.click(within(clear_row).getByRole('button', { name: 'Bg' }));
    expect(useOutputStore.getState().outputState.cleared.bg).toBe(true);
    expect(useOutputStore.getState().outputState.background).toBeNull();

    await user.click(within(clear_row).getByRole('button', { name: 'Content' }));
    expect(useOutputStore.getState().outputState.cleared.content).toBe(true);

    await user.click(within(clear_row).getByRole('button', { name: 'Msg' }));
    expect(useOutputStore.getState().outputState.cleared.message).toBe(true);

    await user.click(within(clear_row).getByRole('button', { name: 'Overlay' }));
    expect(useOutputStore.getState().outputState.cleared.overlay).toBe(true);

    await user.click(within(clear_row).getByRole('button', { name: 'Audio' }));
    expect(useOutputStore.getState().outputState.cleared.audio).toBe(true);
    expect(useOutputStore.getState().outputState.audio.status).toBe('idle');
  });

  it('recolors_sections_and_updates_End_of_Deck_and_Overlays_in_InspectorPanel', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SlidesPanel />
        <InspectorPanel />
      </>
    );

    // Groups tab: Select changes Verse 1 type to Bridge -> recolors slides live
    const groups_panel = screen.getByTestId('inspector-panel-groups');
    const verse1_select = within(groups_panel).getByRole('combobox', { name: /Verse 1/i });
    await user.click(verse1_select);
    await user.click(await screen.findByRole('option', { name: 'Bridge' }));
    expect(screen.getByTestId('slide-card-0')).toHaveAttribute('data-section-type', 'bridge');

    // Metadata tab: shows Amazing Grace, prose key, mono CCLI, and End of Deck Select
    await user.click(screen.getByRole('tab', { name: 'Metadata' }));
    const meta_panel = screen.getByTestId('inspector-panel-metadata');
    expect(within(meta_panel).getByText('Amazing Grace')).toBeInTheDocument();
    expect(within(meta_panel).getByText('John Newton')).toBeInTheDocument();
    const key_el = within(meta_panel).getByText('Key: G');
    expect(key_el).not.toHaveClass('studio-mono');
    const ccli_el = within(meta_panel).getByText('22025');
    expect(ccli_el).toHaveClass('studio-mono');

    const end_of_deck_select = within(meta_panel).getByRole('combobox', { name: /End of Deck/i });
    await user.click(end_of_deck_select);
    await user.click(await screen.findByRole('option', { name: 'Clear lyrics' }));
    expect(useSettingsStore.getState().library.endOfDeckAction).toBe('clear');
    expect(mocks.saveLibrarySettings).toHaveBeenCalledWith({ endOfDeckAction: 'clear' });

    // Overlays tab: displays live statuses and clear triggers
    await user.click(screen.getByRole('tab', { name: 'Overlays' }));
    const overlays_panel = screen.getByTestId('inspector-panel-overlays');
    expect(within(overlays_panel).getByText('Content')).toBeInTheDocument();
    expect(within(overlays_panel).getByText('Background')).toBeInTheDocument();
    expect(within(overlays_panel).getByText('Lower-third message')).toBeInTheDocument();
    expect(within(overlays_panel).getByText('Output Lock')).toBeInTheDocument();
  });

  it('holds_clear_black_logo_across_clicks_and_restores_program_on_lyric_double_click', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SlidesPanel />
        <PreviewPanel />
      </>
    );

    const preview_states = screen.getByTestId('preview-states');
    const clear_btn = within(preview_states).getByRole('button', { name: 'Clear' });
    const black_btn = within(preview_states).getByRole('button', { name: 'Black' });
    const logo_btn = within(preview_states).getByRole('button', { name: 'Logo' });

    // Clear holds across single click in Grid, then double-click restores program
    await user.click(clear_btn);
    expect(useOutputStore.getState().outputState.showState).toBe('clear');

    const card_trigger_1 = within(screen.getByTestId('slide-card-1')).getByRole('button');
    await user.click(card_trigger_1);
    expect(useControlStore.getState().activeSlideIndex).toBe(1);
    expect(useOutputStore.getState().outputState.showState).toBe('clear');

    await user.dblClick(card_trigger_1);
    expect(useOutputStore.getState().outputState.showState).toBe('program');

    // Clear also restores program on double-click in List view
    await user.click(screen.getByRole('tab', { name: 'List' }));
    await user.click(clear_btn);
    expect(useOutputStore.getState().outputState.showState).toBe('clear');

    const row_trigger_2 = within(screen.getByTestId('slide-row-2')).getByRole('button');
    await user.click(row_trigger_2);
    expect(useControlStore.getState().activeSlideIndex).toBe(2);
    expect(useOutputStore.getState().outputState.showState).toBe('clear');

    await user.dblClick(row_trigger_2);
    expect(useOutputStore.getState().outputState.showState).toBe('program');

    // Black keeps holding across double-click until toggled off
    await user.click(black_btn);
    expect(useOutputStore.getState().outputState.showState).toBe('black');
    await user.dblClick(within(screen.getByTestId('slide-row-0')).getByRole('button'));
    expect(useOutputStore.getState().outputState.showState).toBe('black');
    await user.click(black_btn);
    expect(useOutputStore.getState().outputState.showState).toBe('program');

    // Logo keeps holding across double-click until toggled off
    await user.click(logo_btn);
    expect(useOutputStore.getState().outputState.showState).toBe('logo');
    await user.dblClick(within(screen.getByTestId('slide-row-1')).getByRole('button'));
    expect(useOutputStore.getState().outputState.showState).toBe('logo');
    await user.click(logo_btn);
    expect(useOutputStore.getState().outputState.showState).toBe('program');
  });

  it('keeps_clear_independent_while_black_and_logo_are_mutually_exclusive_in_PreviewPanel', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SlidesPanel />
        <PreviewPanel />
      </>
    );

    const preview_states = screen.getByTestId('preview-states');
    const clear_btn = within(preview_states).getByRole('button', { name: 'Clear' });
    const black_btn = within(preview_states).getByRole('button', { name: 'Black' });
    const logo_btn = within(preview_states).getByRole('button', { name: 'Logo' });

    // Black -> Logo turns Black off and activates Logo
    await user.click(black_btn);
    expect(black_btn).toHaveAttribute('aria-pressed', 'true');
    expect(logo_btn).toHaveAttribute('aria-pressed', 'false');

    await user.click(logo_btn);
    expect(black_btn).toHaveAttribute('aria-pressed', 'false');
    expect(logo_btn).toHaveAttribute('aria-pressed', 'true');
    expect(useOutputStore.getState().outputState.showState).toBe('logo');

    // Clear ON while Black is active -> both Clear and Black stay pressed; Logo turns off Black while preserving Clear
    await user.click(black_btn);
    await user.click(clear_btn);
    expect(clear_btn).toHaveAttribute('aria-pressed', 'true');
    expect(black_btn).toHaveAttribute('aria-pressed', 'true');
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    await user.click(logo_btn);
    expect(black_btn).toHaveAttribute('aria-pressed', 'false');
    expect(logo_btn).toHaveAttribute('aria-pressed', 'true');
    expect(clear_btn).toHaveAttribute('aria-pressed', 'true');
    expect(useOutputStore.getState().outputState.showState).toBe('logo');

    // Turning Logo off drops back to Clear hold until double-clicking a slide reveals program
    await user.click(logo_btn);
    expect(logo_btn).toHaveAttribute('aria-pressed', 'false');
    expect(clear_btn).toHaveAttribute('aria-pressed', 'true');
    expect(useOutputStore.getState().outputState.showState).toBe('clear');

    await user.dblClick(within(screen.getByTestId('slide-card-0')).getByRole('button'));
    expect(clear_btn).toHaveAttribute('aria-pressed', 'false');
    expect(useOutputStore.getState().outputState.showState).toBe('program');
  });

  it('renders_grid_thumbnails_with_default_content_template_before_any_slide_is_clicked', () => {
    const custom_template = {
      ...DEFAULT_LIBRARY_FALLBACK.defaultTemplates && useOutputStore.getState().outputState.template,
      id: 'custom-worship',
      name: 'Custom Worship',
      elements: [
        {
          id: 'main-text',
          type: 'text' as const,
          x: 0.08,
          y: 0.2,
          w: 0.84,
          h: 0.6,
          z: 1,
          style: {
            color: '#f59e0b',
            fontFamily: 'Playfair Display'
          }
        }
      ]
    };

    useSettingsStore.setState((state) => ({
      library: {
        ...state.library,
        defaultTemplates: {
          ...state.library.defaultTemplates,
          song: 'custom-worship'
        }
      }
    }));

    useControlStore.setState({
      templates: [custom_template],
      activeDeck: { ...DEFAULT_DEMO_DECK, kind: 'song' },
      activeTemplateOverrideId: null,
      activeSlideIndex: null
    });

    render(<SlidesPanel />);

    const card = screen.getByTestId('slide-card-0');
    const text_el = card.querySelector('[data-element-id="main-text"]') as HTMLElement | null;
    expect(text_el).not.toBeNull();
    expect(text_el?.innerHTML).toContain('Playfair Display');
  });
});

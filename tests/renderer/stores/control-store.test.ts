/**
 * tests/renderer/stores/control-store -- Unit tests for useControlStore orchestration across lower-rank stores.
 * Layer: tests/renderer  Rank: test  (verifies initializeStudio, bottomBin, theme, mode, and forced IPC error toast)
 * Invariant: Errors from IPC or settings forward cleanly to useToastsStore without throwing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type {
  DeckItem,
  DisplayInfo,
  IpcResult,
  LibrarySettings,
  MachineSettings,
  OutputState,
  SectionTypeDef,
  Settings,
  Song,
  SongListResult,
  SongSummary,
  ShortcutArrowPreset,
  ShortcutsConfig,
  Template
} from '../../../src/shared/types';
import { createDefaultShortcutsConfig } from '../../../src/shared/shortcuts';
import {
  DEFAULT_DEMO_DECK,
  useControlStore
} from '../../../src/renderer/model/stores/control-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';

function installControlMocks(): {
  getSettings: ReturnType<typeof vi.fn<() => Promise<IpcResult<Settings>>>>;
  saveMachineSettings: ReturnType<
    typeof vi.fn<(patch: Partial<MachineSettings>) => Promise<IpcResult<MachineSettings>>>
  >;
  saveLibrarySettings: ReturnType<
    typeof vi.fn<(patch: Partial<LibrarySettings>) => Promise<IpcResult<LibrarySettings>>>
  >;
  broadcastOutput: ReturnType<
    typeof vi.fn<(state: OutputState) => Promise<IpcResult<OutputState>>>
  >;
  forceTestError: ReturnType<typeof vi.fn<() => Promise<IpcResult<void>>>>;
  logError: ReturnType<
    typeof vi.fn<(message: string, detail?: string) => Promise<IpcResult<void>>>
  >;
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

  it('updates_mode_viewMode_inspectorTab_search_outputs_and_shortcut', () => {
    useControlStore.getState().setMode('edit');
    useControlStore.getState().setViewMode('list');
    useControlStore.getState().setInspectorTab('overlays');
    useControlStore.getState().setLibrarySearch('grace');
    useControlStore.getState().toggleOutputWindow('output');
    useControlStore.getState().setLastShortcut('Ctrl+Shift+O');

    const state = useControlStore.getState();
    expect(state.mode).toBe('edit');
    expect(state.viewMode).toBe('list');
    expect(state.inspectorTab).toBe('overlays');
    expect(state.librarySearch).toBe('grace');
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

  it('initializes_with_DEFAULT_DEMO_DECK_containing_4_sections_and_6_slides', () => {
    expect(DEFAULT_DEMO_DECK).toMatchObject({
      title: 'Amazing Grace',
      author: 'John Newton',
      key: 'G',
      ccli: '22025'
    });
    expect(DEFAULT_DEMO_DECK.sections).toHaveLength(4);
    expect(DEFAULT_DEMO_DECK.sections.map((s) => s.slides.length)).toEqual([2, 1, 2, 1]);

    const state = useControlStore.getState();
    expect(state.activeDeck?.title).toBe('Amazing Grace');
    expect(state.activeDeck).not.toBe(DEFAULT_DEMO_DECK);
    expect(state.activeSlideIndex).toBeNull();
    expect(state.selectedSlideIndex).toBeNull();
    expect(state.outputLocked).toBe(false);
    expect(state.sectionTypes).toHaveLength(8);
  });

  it('presentSlideAt_updates_indices_status_and_broadcasts_output_with_nextPreview', () => {
    useControlStore.getState().presentSlideAt(1);

    const state = useControlStore.getState();
    expect(state.activeSlideIndex).toBe(1);
    expect(state.selectedSlideIndex).toBe(1);
    expect(state.statusMessage).toBe('Live: Slide 2/6');

    const output = useOutputStore.getState().outputState;
    expect(output.showState).toBe('program');
    expect(output.content.sectionLabel).toBe('Verse 1');
    expect(output.nextPreview?.sectionLabel).toBe('Chorus');

    // Ignores out-of-range indices
    useControlStore.getState().presentSlideAt(-1);
    useControlStore.getState().presentSlideAt(99);
    expect(useControlStore.getState().activeSlideIndex).toBe(1);
  });

  it('stepSlide_handles_prev_next_nextGroup_and_all_endOfDeck_policies', async () => {
    // From null -> index 0
    useControlStore.getState().stepSlide('next');
    expect(useControlStore.getState().activeSlideIndex).toBe(0);

    // At first slide, prev stops
    useControlStore.getState().stepSlide('prev');
    expect(useControlStore.getState().activeSlideIndex).toBe(0);
    expect(useControlStore.getState().statusMessage).toBe('At first slide');

    // next-group from Verse 1 (index 0) -> Chorus (index 2)
    useControlStore.getState().stepSlide('next-group');
    expect(useControlStore.getState().activeSlideIndex).toBe(2);

    // next -> Verse 2 slide 1 (index 3)
    useControlStore.getState().stepSlide('next');
    expect(useControlStore.getState().activeSlideIndex).toBe(3);

    // prev -> Chorus (index 2)
    useControlStore.getState().stepSlide('prev');
    expect(useControlStore.getState().activeSlideIndex).toBe(2);

    // Jump to last slide (index 5, Bridge)
    useControlStore.getState().presentSlideAt(5);
    expect(useControlStore.getState().activeSlideIndex).toBe(5);

    // Policy: 'stop'
    await useSettingsStore.getState().updateLibrarySettings({ endOfDeckAction: 'stop' });
    useControlStore.getState().stepSlide('next');
    expect(useControlStore.getState().activeSlideIndex).toBe(5);
    expect(useControlStore.getState().statusMessage).toBe('End of deck');

    // Policy: 'advance'
    await useSettingsStore.getState().updateLibrarySettings({ endOfDeckAction: 'advance' });
    useControlStore.getState().stepSlide('next-group');
    expect(useControlStore.getState().activeSlideIndex).toBe(5);
    expect(useControlStore.getState().statusMessage).toBe('End of service playlist');

    // Policy: 'clear'
    await useSettingsStore.getState().updateLibrarySettings({ endOfDeckAction: 'clear' });
    useControlStore.getState().stepSlide('next');
    expect(useControlStore.getState().activeSlideIndex).toBeNull();
    expect(useControlStore.getState().statusMessage).toBe('End of deck (cleared)');
    expect(useOutputStore.getState().outputState.cleared.content).toBe(true);
  });

  it('toggleOutputLock_blocks_live_changes_while_updating_selection_and_freeze', () => {
    useControlStore.getState().presentSlideAt(0);
    expect(useOutputStore.getState().outputState.freeze).toBeUndefined();

    useControlStore.getState().toggleOutputLock();
    expect(useControlStore.getState().outputLocked).toBe(true);
    expect(useControlStore.getState().statusMessage).toBe('Output locked');
    expect(useOutputStore.getState().outputState.freeze).toBe(true);

    const rev_before = useOutputStore.getState().outputState.rev;

    // presentSlideAt updates selectedSlideIndex but leaves activeSlideIndex and outputState unchanged
    useControlStore.getState().presentSlideAt(3);
    expect(useControlStore.getState().selectedSlideIndex).toBe(3);
    expect(useControlStore.getState().activeSlideIndex).toBe(0);
    expect(useControlStore.getState().statusMessage).toBe(
      'Output locked — unlock to change live slide'
    );
    expect(useOutputStore.getState().outputState.rev).toBe(rev_before);

    // stepSlide is also blocked
    useControlStore.getState().stepSlide('next');
    expect(useControlStore.getState().activeSlideIndex).toBe(0);
    expect(useControlStore.getState().statusMessage).toBe('Output locked — unlock to advance');
    expect(useOutputStore.getState().outputState.rev).toBe(rev_before);

    useControlStore.getState().toggleOutputLock();
    expect(useControlStore.getState().outputLocked).toBe(false);
    expect(useControlStore.getState().statusMessage).toBe('Output unlocked');
    expect(useOutputStore.getState().outputState.freeze).toBe(false);
  });

  it('jumpToSection_and_setSectionType_and_setActiveDeck_operate_on_activeDeck', () => {
    const bridge_sec = useControlStore.getState().activeDeck?.sections[3];
    expect(bridge_sec).toBeDefined();

    useControlStore.getState().jumpToSection(bridge_sec!.id);
    expect(useControlStore.getState().activeSlideIndex).toBe(5);

    useControlStore.getState().setSectionType(bridge_sec!.id, 'tag');
    expect(useControlStore.getState().activeDeck?.sections[3].type).toBe('tag');

    const custom_deck: DeckItem = {
      id: 'custom',
      kind: 'presentation',
      title: 'Announcements',
      sections: [
        {
          id: 'sec-1',
          label: 'Welcome',
          type: 'intro',
          slides: [{ id: 'a1', lines: ['Welcome!'] }]
        }
      ]
    };
    useControlStore.getState().setActiveDeck(custom_deck);
    expect(useControlStore.getState().activeSlideIndex).toBeNull();
    expect(useControlStore.getState().selectedSlideIndex).toBe(0);
    expect(useControlStore.getState().activeDeck?.title).toBe('Announcements');

    useControlStore.getState().setActiveDeck(null);
    expect(useControlStore.getState().selectedSlideIndex).toBeNull();
  });

  it('duplicateSlide_inserts_unique_copy_after_original_and_deleteSlide_adjusts_indices', () => {
    const first_slide = useControlStore.getState().activeDeck!.sections[0].slides[0];
    useControlStore.getState().presentSlideAt(2); // Chorus (flatIndex 2)

    useControlStore.getState().duplicateSlide(first_slide.id);
    const v1_slides = useControlStore.getState().activeDeck!.sections[0].slides;
    expect(v1_slides).toHaveLength(3);
    expect(v1_slides[1].id).toBe(`${first_slide.id}-copy-1`);
    expect(v1_slides[1].lines).toEqual(first_slide.lines);
    // Active slide shifted from 2 to 3 because duplicate was inserted before it
    expect(useControlStore.getState().activeSlideIndex).toBe(3);

    // Second duplicate increments suffix uniquely
    useControlStore.getState().duplicateSlide(first_slide.id);
    expect(useControlStore.getState().activeDeck!.sections[0].slides[1].id).toBe(
      `${first_slide.id}-copy-2`
    );
    expect(useControlStore.getState().activeSlideIndex).toBe(4);

    // Deleting a slide before active shifts activeSlideIndex down
    useControlStore.getState().deleteSlide(`${first_slide.id}-copy-2`);
    expect(useControlStore.getState().activeSlideIndex).toBe(3);

    // Deleting the active slide itself clears activeSlideIndex safely and clamps selection
    const chorus_slide_id = useControlStore.getState().activeDeck!.sections[1].slides[0].id;
    useControlStore.getState().deleteSlide(chorus_slide_id);
    expect(useControlStore.getState().activeSlideIndex).toBeNull();
    expect(useControlStore.getState().selectedSlideIndex).toBe(3);
  });

  it('loadSectionTypes_and_saveSectionTypes_sync_via_IPC_and_report_errors', async () => {
    const custom_types: SectionTypeDef[] = [
      { id: 'verse', label: 'Verse', colorToken: '--section-verse', customColor: '#112233' },
      { id: 'other', label: 'Other', colorToken: '--section-other' }
    ];
    const getSectionTypes = vi.fn(async (): Promise<IpcResult<SectionTypeDef[]>> => ({
      ok: true,
      data: custom_types
    }));
    const saveSectionTypes = vi.fn(
      async (types: SectionTypeDef[]): Promise<IpcResult<SectionTypeDef[]>> => ({
        ok: true,
        data: types
      })
    );

    const bridge = (window as unknown as { presenter: Partial<PresenterBridge> }).presenter;
    bridge.getSectionTypes = getSectionTypes;
    bridge.saveSectionTypes = saveSectionTypes;

    await useControlStore.getState().initializeStudio();
    expect(getSectionTypes).toHaveBeenCalledTimes(1);
    expect(useControlStore.getState().sectionTypes).toEqual(custom_types);

    const updated_types: SectionTypeDef[] = [
      ...custom_types,
      { id: 'hook', label: 'Hook', colorToken: '--section-chorus' }
    ];
    await useControlStore.getState().saveSectionTypes(updated_types);
    expect(saveSectionTypes).toHaveBeenCalledWith(updated_types);
    expect(useControlStore.getState().sectionTypes).toEqual(updated_types);

    saveSectionTypes.mockResolvedValueOnce({
      ok: false,
      error: { code: 'IO_ERROR', message: 'Cannot write sectiontypes.json' }
    });
    await useControlStore.getState().saveSectionTypes(custom_types);
    expect(useToastsStore.getState().toasts).toHaveLength(1);
    expect(useToastsStore.getState().toasts[0].title).toBe('Cannot write sectiontypes.json');
  });

  it('presentSlideAt_holds_clear_black_logo_and_releases_clear_only_with_releaseClear_when_unlocked', () => {
    useOutputStore.getState().setOutput({ showState: 'clear' });
    useControlStore.getState().presentSlideAt(1);
    expect(useControlStore.getState().activeSlideIndex).toBe(1);
    expect(useOutputStore.getState().outputState.showState).toBe('clear');

    useControlStore.getState().stepSlide('next');
    expect(useControlStore.getState().activeSlideIndex).toBe(2);
    expect(useOutputStore.getState().outputState.showState).toBe('clear');

    // Locked output blocks releasing Clear even with releaseClear: true
    useControlStore.getState().toggleOutputLock();
    useControlStore.getState().presentSlideAt(3, { releaseClear: true });
    expect(useControlStore.getState().activeSlideIndex).toBe(2);
    expect(useOutputStore.getState().outputState.showState).toBe('clear');

    // Unlocked + releaseClear: true restores program
    useControlStore.getState().toggleOutputLock();
    useControlStore.getState().presentSlideAt(3, { releaseClear: true });
    expect(useControlStore.getState().activeSlideIndex).toBe(3);
    expect(useOutputStore.getState().outputState.showState).toBe('program');

    // Black and Logo continue holding even when releaseClear: true is passed
    useOutputStore.getState().setOutput({ showState: 'black' });
    useControlStore.getState().presentSlideAt(4, { releaseClear: true });
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    useOutputStore.getState().setOutput({ showState: 'logo' });
    useControlStore.getState().presentSlideAt(5, { releaseClear: true });
    expect(useOutputStore.getState().outputState.showState).toBe('logo');
  });
});

describe('useControlStore M6 shortcuts & show states', () => {
  let mocks: ReturnType<typeof installControlMocks>;
  let saveShortcuts: ReturnType<
    typeof vi.fn<(config: ShortcutsConfig) => Promise<IpcResult<ShortcutsConfig>>>
  >;

  beforeEach(() => {
    mocks = installControlMocks();
    const stored = createDefaultShortcutsConfig('leftRight');
    stored.bindings.toggleClear = ['Mod+Shift+C'];
    saveShortcuts = vi.fn(async (config: ShortcutsConfig): Promise<IpcResult<ShortcutsConfig>> => ({
      ok: true,
      data: config
    }));
    Object.assign(window.presenter as unknown as Partial<PresenterBridge>, {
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
    });
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('initializeStudio_loads_shortcuts_and_seeds_logoMedia_into_output_state', async () => {
    await useControlStore.getState().initializeStudio();

    expect(useControlStore.getState().shortcuts.bindings.toggleClear).toEqual(['Mod+Shift+C']);
    expect(useOutputStore.getState().outputState.logoMedia).toMatchObject({
      kind: 'image',
      src: 'media://church-logo.png'
    });
  });

  it('setShortcutArrowPreset_and_resetShortcuts_persist_through_ipc', async () => {
    await useControlStore.getState().setShortcutArrowPreset('upDown');
    expect(saveShortcuts).toHaveBeenCalledTimes(1);
    expect(useControlStore.getState().shortcuts.arrowPreset).toBe('upDown');
    expect(useControlStore.getState().shortcuts.bindings.nextSlide).toEqual(['Space', 'ArrowDown']);

    await useControlStore.getState().resetShortcuts();
    expect(useControlStore.getState().shortcuts.arrowPreset).toBe('leftRight');
    expect(useControlStore.getState().shortcuts.bindings.nextSlide).toEqual([
      'Space',
      'ArrowRight'
    ]);
  });

  it('saveShortcuts_reports_toast_and_keeps_previous_keymap_on_ipc_failure', async () => {
    saveShortcuts.mockResolvedValueOnce({
      ok: false,
      error: { code: 'INTERNAL', message: 'disk full' }
    });
    const before = useControlStore.getState().shortcuts;
    await useControlStore.getState().saveShortcuts(createDefaultShortcutsConfig('upDown'));
    expect(useControlStore.getState().shortcuts).toBe(before);
    expect(useToastsStore.getState().toasts.length).toBeGreaterThan(0);
  });

  it('dispatchShortcutAction_toggles_black_logo_clear_and_clearAll', () => {
    const dispatch = useControlStore.getState().dispatchShortcutAction;
    dispatch('toggleBlack');
    expect(useOutputStore.getState().outputState.showState).toBe('black');
    dispatch('toggleBlack');
    expect(useOutputStore.getState().outputState.showState).toBe('program');

    dispatch('toggleLogo');
    expect(useOutputStore.getState().outputState.showState).toBe('logo');
    dispatch('toggleClear');
    expect(useOutputStore.getState().outputState.clearHeld).toBe(true);
    expect(useOutputStore.getState().outputState.showState).toBe('logo');

    dispatch('clearAll');
    const state = useOutputStore.getState().outputState;
    expect(state.showState).toBe('program');
    expect(state.clearHeld).toBe(false);
    expect(state.cleared).toEqual({
      bg: true,
      content: true,
      message: true,
      overlay: true,
      audio: true
    });
  });

  it('dispatchShortcutAction_drives_navigation_sections_windows_and_placeholders', () => {
    const dispatch = useControlStore.getState().dispatchShortcutAction;
    dispatch('nextSlide');
    expect(useControlStore.getState().activeSlideIndex).toBe(0);
    dispatch('jumpSection3');
    expect(useControlStore.getState().activeSlideIndex).toBe(3);
    dispatch('nextSlide');
    expect(useControlStore.getState().activeSlideIndex).toBe(4);
    dispatch('prevGroup');
    expect(useControlStore.getState().activeSlideIndex).toBe(3);
    dispatch('prevSlide');
    expect(useControlStore.getState().activeSlideIndex).toBe(2);
    dispatch('jumpSection9');
    expect(useControlStore.getState().activeSlideIndex).toBe(2);

    dispatch('toggleStageWindow');
    expect(useControlStore.getState().outputsOpen.stage).toBe(true);
    dispatch('newSong');
    expect(useControlStore.getState().newSongModalOpen).toBe(true);
    dispatch('countdownStartPause');
    expect(useControlStore.getState().timers.find((t) => t.id === 'timer-countdown')?.status).toBe(
      'running'
    );
    expect(useControlStore.getState().statusMessage).toMatch(/Running/);
    dispatch('countdownReset');
    expect(useControlStore.getState().timers.find((t) => t.id === 'timer-countdown')?.status).toBe(
      'idle'
    );
  });

  it('setLogoMedia_persists_library_setting_and_updates_output_logo_and_empty_background', async () => {
    await useControlStore.getState().initializeStudio();
    await useControlStore.getState().setLogoMedia('media://new-logo.mp4');

    expect(mocks.saveLibrarySettings).toHaveBeenCalledWith({ logoMedia: 'media://new-logo.mp4' });
    const state = useOutputStore.getState().outputState;
    expect(state.logoMedia).toMatchObject({ kind: 'video', src: 'media://new-logo.mp4' });
    expect(state.emptyBackground).toMatchObject({ src: 'media://new-logo.mp4' });

    await useControlStore.getState().setLogoMedia(null);
    expect(useOutputStore.getState().outputState.logoMedia).toBeNull();
  });
});

describe('useControlStore M6.1 library organization', () => {
  const GRACE: Song = {
    schemaVersion: 1,
    slug: 'grace',
    title: 'Grace',
    tags: ['Hymn'],
    collections: [],
    lyricsRaw: '[Verse 1]\nAmazing grace',
    sections: [
      {
        id: 'v1',
        label: 'Verse 1',
        type: 'verse',
        slides: [
          { id: 's1', lines: ['Amazing grace'] },
          { id: 's2', lines: ['How sweet'] }
        ]
      }
    ]
  };
  const GRACE_SUMMARY: SongSummary = {
    slug: 'grace',
    title: 'Grace',
    tags: ['Hymn'],
    collections: [],
    slideCount: 2
  };
  let bridge_mocks: {
    listSongs: ReturnType<typeof vi.fn>;
    readSong: ReturnType<typeof vi.fn>;
    markSongPresented: ReturnType<typeof vi.fn>;
    setSongCollections: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    installControlMocks();
    bridge_mocks = {
      listSongs: vi.fn(async (): Promise<IpcResult<SongListResult>> => ({
        ok: true,
        data: { songs: [{ ...GRACE_SUMMARY }], corruptCount: 0 }
      })),
      readSong: vi.fn(async (): Promise<IpcResult<Song>> => ({ ok: true, data: GRACE })),
      markSongPresented: vi.fn(async (): Promise<IpcResult<Song>> => ({
        ok: true,
        data: { ...GRACE, lastPresentedAt: '2026-12-11T09:00:00.000Z' }
      })),
      setSongCollections: vi.fn(
        async (_slug: string, collections: string[]): Promise<IpcResult<Song>> => ({
          ok: true,
          data: { ...GRACE, collections }
        })
      )
    };
    Object.assign(window.presenter as unknown as Partial<PresenterBridge>, bridge_mocks);
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('stores_smart_filter_and_collection_and_reset_clears_them', () => {
    useControlStore.getState().setLibrarySmartFilter({ kind: 'tag', tag: 'Hymn' });
    useControlStore.getState().setLibraryCollection('Sunday Worship');
    expect(useControlStore.getState().librarySmartFilter).toEqual({ kind: 'tag', tag: 'Hymn' });
    expect(useControlStore.getState().libraryCollection).toBe('Sunday Worship');

    useControlStore.getState().reset();
    expect(useControlStore.getState().librarySmartFilter).toEqual({ kind: 'all' });
    expect(useControlStore.getState().libraryCollection).toBeNull();
  });

  it('marks_a_song_presented_once_when_it_first_goes_live', async () => {
    await useControlStore.getState().loadSongs();
    await useControlStore.getState().selectSong('grace');
    expect(bridge_mocks.markSongPresented).not.toHaveBeenCalled();

    useControlStore.getState().presentSlideAt(0);
    useControlStore.getState().presentSlideAt(1);
    await vi.waitFor(() =>
      expect(useControlStore.getState().songs[0].lastPresentedAt).toBe('2026-12-11T09:00:00.000Z')
    );
    expect(bridge_mocks.markSongPresented).toHaveBeenCalledTimes(1);
    expect(bridge_mocks.markSongPresented).toHaveBeenCalledWith('grace');
  });

  it('keeps_the_live_slide_when_an_older_plain_select_resolves_after_present_first', async () => {
    await useControlStore.getState().loadSongs();
    // Double-click = click (plain select) + dblclick (present first); the plain fetch resolves last.
    let resolvePlainFetch: (value: IpcResult<Song>) => void = () => {};
    bridge_mocks.readSong.mockImplementationOnce(
      () =>
        new Promise<IpcResult<Song>>((resolve) => {
          resolvePlainFetch = resolve;
        })
    );
    const plain_select = useControlStore.getState().selectSong('grace');
    await useControlStore.getState().selectSong('grace', { presentFirst: true });
    expect(useControlStore.getState().activeSlideIndex).toBe(0);

    resolvePlainFetch({ ok: true, data: GRACE });
    await plain_select;
    expect(useControlStore.getState().activeSlideIndex).toBe(0);

    useControlStore.getState().stepSlide('next');
    expect(useControlStore.getState().activeSlideIndex).toBe(1);
  });

  it('keeps_the_live_song_marked_live_when_it_is_clicked_again_or_reopened_after_another_song', async () => {
    await useControlStore.getState().loadSongs();
    await useControlStore.getState().selectSong('grace', { presentFirst: true });
    useControlStore.getState().stepSlide('next');
    const live_index = useControlStore.getState().activeSlideIndex;
    expect(live_index).not.toBeNull();

    // Single click on the song that is on air keeps its live slide.
    await useControlStore.getState().selectSong('grace');
    expect(useControlStore.getState().activeSlideIndex).toBe(live_index);

    // Previewing another song shows nothing live there; going back restores the on-air slide.
    bridge_mocks.readSong.mockResolvedValueOnce({
      ok: true,
      data: { ...GRACE, slug: 'hope', title: 'Hope' }
    });
    await useControlStore.getState().selectSong('hope');
    expect(useControlStore.getState().activeSlideIndex).toBeNull();
    await useControlStore.getState().selectSong('grace');
    expect(useControlStore.getState().activeSlideIndex).toBe(live_index);

    // Next advances from the restored live slide instead of re-presenting the first one.
    const rev_before = useOutputStore.getState().outputState.rev;
    useControlStore.getState().stepSlide('prev');
    expect(useControlStore.getState().activeSlideIndex).toBe((live_index as number) - 1);
    expect(useOutputStore.getState().outputState.rev).toBe(rev_before + 1);
  });

  it('sets_song_collections_and_updates_the_library_summary', async () => {
    await useControlStore.getState().loadSongs();
    await useControlStore.getState().setSongCollections('grace', ['Sunday Worship']);
    expect(bridge_mocks.setSongCollections).toHaveBeenCalledWith('grace', ['Sunday Worship']);
    expect(useControlStore.getState().songs[0].collections).toEqual(['Sunday Worship']);
  });

  it('reloads_library_and_open_song_deck_on_external_change_without_touching_output', async () => {
    await useControlStore.getState().loadSongs();
    await useControlStore.getState().selectSong('grace');
    useControlStore.getState().presentSlideAt(0);
    const rev_before = useOutputStore.getState().outputState.rev;

    bridge_mocks.readSong.mockResolvedValueOnce({
      ok: true,
      data: {
        ...GRACE,
        sections: [{ ...GRACE.sections[0], slides: [{ id: 's1', lines: ['Edited outside'] }] }]
      }
    });
    await useControlStore
      .getState()
      .handleLibraryChanged({ kinds: ['songs'], paths: ['songs/grace/lyrics.txt'] });

    expect(bridge_mocks.listSongs).toHaveBeenCalledTimes(2);
    expect(useControlStore.getState().activeSong?.sections[0].slides[0].lines).toEqual([
      'Edited outside'
    ]);
    expect(useOutputStore.getState().outputState.rev).toBe(rev_before);

    await useControlStore
      .getState()
      .handleLibraryChanged({ kinds: ['playlists'], paths: ['playlists/a.json'] });
    expect(bridge_mocks.listSongs).toHaveBeenCalledTimes(2);
  });
});

describe('useControlStore M7 output window', () => {
  const DISPLAYS: DisplayInfo[] = [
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
  let window_mocks: {
    toggleWindow: ReturnType<typeof vi.fn>;
    listDisplays: ReturnType<typeof vi.fn>;
    setOutputDisplay: ReturnType<typeof vi.fn>;
    setStageDisplay: ReturnType<typeof vi.fn>;
    setConfidenceDisplay: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    installControlMocks();
    window_mocks = {
      toggleWindow: vi.fn(async (kind: 'output' | 'stage' | 'confidence') => ({
        ok: true,
        data: { [kind]: true }
      })),
      listDisplays: vi.fn(async () => ({ ok: true, data: DISPLAYS })),
      setOutputDisplay: vi.fn(async (display_id: string | null) => ({
        ok: true,
        data: { ...DEFAULT_MACHINE_FALLBACK, outputMonitor: display_id }
      })),
      setStageDisplay: vi.fn(async (display_id: string | null) => ({
        ok: true,
        data: { ...DEFAULT_MACHINE_FALLBACK, stageMonitor: display_id }
      })),
      setConfidenceDisplay: vi.fn(async (display_id: string | null) => ({
        ok: true,
        data: { ...DEFAULT_MACHINE_FALLBACK, confidenceMonitor: display_id }
      }))
    };
    Object.assign(window.presenter as unknown as Partial<PresenterBridge>, window_mocks);
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('toggles_the_real_output_stage_and_confidence_windows_through_ipc_and_follows_os_close_pushes', async () => {
    useControlStore.getState().toggleOutputWindow('output');
    await vi.waitFor(() => expect(useControlStore.getState().outputsOpen.output).toBe(true));
    expect(window_mocks.toggleWindow).toHaveBeenCalledWith('output');

    useControlStore.getState().handleWindowsState({ output: false });
    expect(useControlStore.getState().outputsOpen.output).toBe(false);

    // Stage is a real IPC window (M8).
    useControlStore.getState().toggleOutputWindow('stage');
    await vi.waitFor(() => expect(useControlStore.getState().outputsOpen.stage).toBe(true));
    expect(window_mocks.toggleWindow).toHaveBeenCalledWith('stage');

    useControlStore.getState().handleWindowsState({ stage: false });
    expect(useControlStore.getState().outputsOpen.stage).toBe(false);

    // Confidence is also a real IPC window (M8.1).
    useControlStore.getState().toggleOutputWindow('confidence');
    await vi.waitFor(() => expect(useControlStore.getState().outputsOpen.confidence).toBe(true));
    expect(window_mocks.toggleWindow).toHaveBeenCalledWith('confidence');

    useControlStore.getState().handleWindowsState({ confidence: false });
    expect(useControlStore.getState().outputsOpen.confidence).toBe(false);
    expect(window_mocks.toggleWindow).toHaveBeenCalledTimes(3);
  });

  it('loads_displays_and_persists_the_chosen_output_stage_and_confidence_displays', async () => {
    await useControlStore.getState().loadDisplays();
    expect(useControlStore.getState().displays).toEqual(DISPLAYS);

    await useControlStore.getState().setOutputDisplay('2');
    expect(window_mocks.setOutputDisplay).toHaveBeenCalledWith('2');
    expect(useSettingsStore.getState().machine.outputMonitor).toBe('2');

    await useControlStore.getState().setOutputDisplay(null);
    expect(useSettingsStore.getState().machine.outputMonitor).toBeNull();

    await useControlStore.getState().setStageDisplay('2');
    expect(window_mocks.setStageDisplay).toHaveBeenCalledWith('2');
    expect(useSettingsStore.getState().machine.stageMonitor).toBe('2');

    await useControlStore.getState().setStageDisplay(null);
    expect(useSettingsStore.getState().machine.stageMonitor).toBeNull();

    await useControlStore.getState().setConfidenceDisplay('2');
    expect(window_mocks.setConfidenceDisplay).toHaveBeenCalledWith('2');
    expect(useSettingsStore.getState().machine.confidenceMonitor).toBe('2');

    await useControlStore.getState().setConfidenceDisplay(null);
    expect(useSettingsStore.getState().machine.confidenceMonitor).toBeNull();
  });

  it('honors_cross_item_next_setting_for_stage_next_preview', async () => {
    useControlStore.setState({
      activePlaylist: {
        schemaVersion: 1,
        id: 'sunday-1',
        name: 'Sunday',
        createdAt: '2026-12-13T00:00:00.000Z',
        updatedAt: '2026-12-13T00:00:00.000Z',
        items: [
          { id: 'item-1', kind: 'song', title: 'Amazing Grace', songSlug: 'amazing-grace' },
          {
            id: 'item-2',
            kind: 'song',
            title: 'How Great Thou Art',
            songSlug: 'how-great',
            subtitle: 'Key of A'
          }
        ]
      },
      activeServiceItemId: 'item-1'
    });

    // Present the last slide of the default demo deck (6 slides -> index 5).
    useControlStore.getState().presentSlideAt(5);
    expect(useOutputStore.getState().outputState.nextPreview?.title).toBe('How Great Thou Art');
    expect(useOutputStore.getState().outputState.nextPreview?.isNextItemPreview).toBe(true);
    expect(useOutputStore.getState().outputState.nextItemTitle).toBe('How Great Thou Art');

    // Switching crossItemNext to 'blank' clears the cross-item next preview immediately.
    await useControlStore.getState().applySettingsUpdate({}, { crossItemNext: 'blank' });
    expect(useOutputStore.getState().outputState.nextPreview).toBeUndefined();
    expect(useOutputStore.getState().outputState.nextItemTitle).toBeUndefined();
  });
});

describe('useControlStore M9 templates & safeAreaPct', () => {
  const SAMPLE_TEMPLATES: Template[] = [
    {
      schemaVersion: 1,
      id: 'default-song',
      name: 'Default Center',
      transition: { type: 'fade', durationMs: 300 },
      elements: [
        {
          id: 'el-content',
          type: 'content',
          x: 0.08,
          y: 0.14,
          w: 0.84,
          h: 0.72,
          z: 1,
          style: { fontSize: 64, autoShrink: true, minSize: 16 }
        }
      ]
    },
    {
      schemaVersion: 1,
      id: 'lower-third',
      name: 'Lower-Third Bar',
      transition: { type: 'fade', durationMs: 250 },
      elements: [
        {
          id: 'el-content',
          type: 'content',
          x: 0.08,
          y: 0.74,
          w: 0.84,
          h: 0.18,
          z: 1,
          style: { fontSize: 44, align: 'left', autoShrink: true, minSize: 18 }
        }
      ]
    }
  ];

  let template_mocks: {
    listTemplates: ReturnType<typeof vi.fn>;
    saveTemplate: ReturnType<typeof vi.fn>;
    duplicateTemplate: ReturnType<typeof vi.fn>;
    deleteTemplate: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    installControlMocks();
    template_mocks = {
      listTemplates: vi.fn(async () => ({
        ok: true,
        data: { templates: SAMPLE_TEMPLATES, corrupt: [] }
      })),
      saveTemplate: vi.fn(async (tpl: Template) => ({
        ok: true,
        data: { ...tpl, id: tpl.id || 'custom-template' }
      })),
      duplicateTemplate: vi.fn(async () => ({
        ok: true,
        data: { ...SAMPLE_TEMPLATES[0], id: 'default-song-copy', name: 'Default Center (Copy)' }
      })),
      deleteTemplate: vi.fn(async () => ({ ok: true, data: undefined }))
    };
    Object.assign(window.presenter as unknown as Partial<PresenterBridge>, template_mocks);
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('loads_saves_applies_duplicates_deletes_templates_and_updates_live_output_on_save', async () => {
    await useControlStore.getState().loadTemplates();
    expect(useControlStore.getState().templates).toHaveLength(2);

    // Apply lower-third to live output
    useControlStore.getState().applyTemplateToLive('lower-third');
    expect(useOutputStore.getState().outputState.template.id).toBe('lower-third');

    // Editing and saving the live template pushes the updated template to OutputState immediately
    const edited: Template = {
      ...SAMPLE_TEMPLATES[1],
      name: 'Lower-Third Updated',
      elements: [{ ...SAMPLE_TEMPLATES[1].elements[0], y: 0.7 }]
    };
    await useControlStore.getState().saveTemplate(edited);
    expect(template_mocks.saveTemplate).toHaveBeenCalledWith(edited);
    expect(useOutputStore.getState().outputState.template.name).toBe('Lower-Third Updated');
    expect(useOutputStore.getState().outputState.template.elements[0].y).toBe(0.7);

    // Set default template for song and verify presenting a song applies it
    await useControlStore.getState().setDefaultTemplate('song', 'lower-third');
    expect(useSettingsStore.getState().library.defaultTemplates.song).toBe('lower-third');

    // Duplicate & delete
    const copy = await useControlStore.getState().duplicateTemplate('default-song');
    expect(copy?.id).toBe('default-song-copy');
    const removed = await useControlStore.getState().deleteTemplate('default-song-copy');
    expect(removed).toBe(true);

    // Safe area persists and broadcasts to OutputState
    await useControlStore.getState().setSafeAreaPct(6);
    expect(useSettingsStore.getState().machine.safeAreaPct).toBe(6);
    expect(useOutputStore.getState().outputState.safeAreaPct).toBe(6);
  });
});

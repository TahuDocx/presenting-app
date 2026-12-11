/**
 * renderer/model/stores/control-store -- Control studio workspace state and cross-store orchestrator.
 * Layer: renderer/model/stores  Rank: 4  (composes lower-rank output, settings, and toasts stores)
 * Invariant: Only Rank 4 store; orchestrates settings, output sync, deck transport, and non-blocking errors.
 */
import { create } from 'zustand';
import type { PresenterBridge } from '../../../shared/ipc';
import { songToDeckItem } from '../../../shared/lyrics';
import type {
  BibleVerse,
  BottomBinTabId,
  CreateSongInput,
  DeckItem,
  ImportSongInput,
  InspectorTabId,
  LibraryFilterKind,
  SectionTypeDef,
  Slide,
  Song,
  SongEmptySlideMode,
  SongSummary,
  StudioMode,
  UpdateSongPropertiesInput
} from '../../../shared/types';
import { resolveEmptyBackground } from '../../../shared/types';
import {
  DEFAULT_SECTION_TYPES,
  buildFlatDeckSlides,
  computeNextSlideAction
} from '../../render/group-colors';
import { formatVerseRangeRef, versesToDeckItem } from '../data/scripture';
import { fetchSectionTypes, persistSectionTypes } from '../data/section-types';
import {
  createSongViaIpc,
  deleteSongViaIpc,
  duplicateSongViaIpc,
  fetchSong,
  fetchSongs,
  importSongViaIpc,
  persistSongSectionType,
  revealSongInFolder,
  updateSongPropertiesViaIpc
} from '../data/songs';
import { useOutputStore } from './output-store';
import type { PresentSlideOptions } from './output-store';
import { useSettingsStore } from './settings-store';
import { useToastsStore } from './toasts-store';

export interface OutputsOpenState {
  output: boolean;
  stage: boolean;
  confidence: boolean;
}

export interface ImportSongDraft {
  lyricsText: string;
  titleFallback: string;
}

export interface ActiveBiblePassage {
  translationId: string;
  translationAbbreviation: string;
  verses: BibleVerse[];
}

export const DEFAULT_DEMO_DECK: DeckItem = {
  id: 'demo-amazing-grace',
  kind: 'song',
  title: 'Amazing Grace',
  author: 'John Newton',
  key: 'G',
  ccli: '22025',
  copyright: 'Public Domain',
  sections: [
    {
      id: 'sec-verse-1',
      label: 'Verse 1',
      type: 'verse',
      slides: [
        {
          id: 'ag-v1-1',
          lines: ['Amazing grace how sweet the sound', 'That saved a wretch like me']
        },
        {
          id: 'ag-v1-2',
          lines: ['I once was lost, but now am found', 'Was blind, but now I see']
        }
      ]
    },
    {
      id: 'sec-chorus',
      label: 'Chorus',
      type: 'chorus',
      slides: [
        {
          id: 'ag-c-1',
          lines: ['My chains are gone, I’ve been set free', 'My God, my Savior has ransomed me']
        }
      ]
    },
    {
      id: 'sec-verse-2',
      label: 'Verse 2',
      type: 'verse',
      slides: [
        {
          id: 'ag-v2-1',
          lines: ['Through many dangers, toils, and snares', 'I have already come']
        },
        {
          id: 'ag-v2-2',
          lines: ['’Tis grace has brought me safe thus far', 'And grace will lead me home']
        }
      ]
    },
    {
      id: 'sec-bridge',
      label: 'Bridge',
      type: 'bridge',
      slides: [
        {
          id: 'ag-b-1',
          lines: ['When we’ve been there ten thousand years', 'Bright shining as the sun']
        }
      ]
    }
  ]
};

export interface ControlStoreState {
  mode: StudioMode;
  viewMode: 'grid' | 'list';
  inspectorTab: InspectorTabId;
  librarySearch: string;
  libraryFilter: LibraryFilterKind;
  outputsOpen: OutputsOpenState;
  lastShortcut: string;
  statusMessage: string;
  activeDeck: DeckItem | null;
  activeSlideIndex: number | null;
  selectedSlideIndex: number | null;
  outputLocked: boolean;
  sectionTypes: SectionTypeDef[];
  songs: SongSummary[];
  activeSongSlug: string | null;
  activeSong: Song | null;
  activeBiblePassage: ActiveBiblePassage | null;
  importSongModalOpen: boolean;
  importSongDraft: ImportSongDraft | null;
  newSongModalOpen: boolean;
  songPropertiesTarget: Song | null;
  initializeStudio: () => Promise<void>;
  loadSectionTypes: () => Promise<void>;
  saveSectionTypes: (types: SectionTypeDef[]) => Promise<void>;
  loadSongs: () => Promise<void>;
  selectSong: (slug: string, options?: { presentFirst?: boolean }) => Promise<void>;
  setDefaultSongEmptySlide: (mode: SongEmptySlideMode) => Promise<void>;
  presentBibleVerses: (
    verses: BibleVerse[],
    translation_id: string,
    translation_abbr: string,
    options?: { presentFirst?: boolean }
  ) => void;
  setBibleDisplaySettings: (patch: {
    versesPerSlide?: number;
    showVerseNumbers?: boolean;
  }) => Promise<void>;
  queueBibleToService: (verses: readonly BibleVerse[], translation_abbr: string) => void;
  openImportSongModal: (draft?: ImportSongDraft) => void;
  closeImportSongModal: () => void;
  importSong: (input: ImportSongInput) => Promise<boolean>;
  openNewSongModal: () => void;
  closeNewSongModal: () => void;
  createSong: (input: CreateSongInput) => Promise<Song | null>;
  openSongPropertiesModal: (slug: string) => Promise<void>;
  closeSongPropertiesModal: () => void;
  updateSongProperties: (input: UpdateSongPropertiesInput) => Promise<boolean>;
  duplicateSong: (slug: string) => Promise<void>;
  deleteSong: (slug: string) => Promise<void>;
  revealSong: (slug: string) => Promise<void>;
  setActiveDeck: (deck: DeckItem | null) => void;
  presentSlideAt: (index: number, options?: PresentSlideOptions) => void;
  stepSlide: (direction: 'prev' | 'next' | 'next-group') => void;
  jumpToSection: (section_id: string) => void;
  setSectionType: (section_id: string, type_id: string) => void;
  duplicateSlide: (slide_id: string) => void;
  deleteSlide: (slide_id: string) => void;
  toggleOutputLock: () => void;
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

function cloneSlide(slide: Slide, override_id?: string): Slide {
  return {
    ...slide,
    id: override_id ?? slide.id,
    lines: [...slide.lines],
    elements: slide.elements
      ? slide.elements.map((el) => ({ ...el, style: { ...el.style } }))
      : undefined
  };
}

function cloneDefaultDemoDeck(): DeckItem {
  return {
    ...DEFAULT_DEMO_DECK,
    sections: DEFAULT_DEMO_DECK.sections.map((section) => ({
      ...section,
      slides: section.slides.map((slide) => cloneSlide(slide))
    })),
    arrangement: DEFAULT_DEMO_DECK.arrangement ? [...DEFAULT_DEMO_DECK.arrangement] : undefined
  };
}

function cloneDefaultSectionTypes(): SectionTypeDef[] {
  return DEFAULT_SECTION_TYPES.map((item) => ({ ...item }));
}

function collectSlideIds(deck: DeckItem): Set<string> {
  const ids = new Set<string>();
  for (const section of deck.sections) {
    for (const slide of section.slides) {
      ids.add(slide.id);
    }
  }
  return ids;
}

function createUniqueCopyId(base_id: string, existing_ids: ReadonlySet<string>): string {
  let suffix = 1;
  while (existing_ids.has(`${base_id}-copy-${suffix}`)) {
    suffix += 1;
  }
  return `${base_id}-copy-${suffix}`;
}

const INITIAL_OUTPUTS_OPEN: OutputsOpenState = {
  output: false,
  stage: false,
  confidence: false
};

/**
 * Zustand store orchestrating Control Studio UI state across settings, output, and toast stores.
 * Side effect: initializes settings/section types via IPC, broadcasts output state, and reports IPC errors.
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
  activeDeck: cloneDefaultDemoDeck(),
  activeSlideIndex: null,
  selectedSlideIndex: null,
  outputLocked: false,
  sectionTypes: cloneDefaultSectionTypes(),
  songs: [],
  activeSongSlug: null,
  activeSong: null,
  activeBiblePassage: null,
  importSongModalOpen: false,
  importSongDraft: null,
  newSongModalOpen: false,
  songPropertiesTarget: null,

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

    if (getPresenterBridge()?.getSectionTypes) {
      await get().loadSectionTypes();
    }
    if (getPresenterBridge()?.listSongs) {
      await get().loadSongs();
    }
  },

  loadSectionTypes: async () => {
    const res = await fetchSectionTypes();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to load section types');
      return;
    }
    set({ sectionTypes: res.data });
  },

  saveSectionTypes: async (types) => {
    const res = await persistSectionTypes(types);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save section types');
      return;
    }
    set({ sectionTypes: res.data });
  },

  loadSongs: async () => {
    const res = await fetchSongs();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to load songs library');
      return;
    }
    set({ songs: res.data.songs });
    if (res.data.corruptCount > 0) {
      useToastsStore.getState().pushToast({
        tone: 'warning',
        title: `${res.data.corruptCount} song file(s) flagged`,
        detail: 'Corrupt song entries were skipped without blocking the library.'
      });
    }
  },

  selectSong: async (slug, options) => {
    const summary = get().songs.find((item) => item.slug === slug);
    if (summary?.corrupt) {
      useToastsStore.getState().pushToast({
        tone: 'warning',
        title: `Cannot open "${summary.title}"`,
        detail: summary.errorMessage ?? 'Song metadata or lyrics file is corrupt.'
      });
      return;
    }

    const res = await fetchSong(slug);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, `Failed to open song "${slug}"`);
      return;
    }

    const empty_mode = useSettingsStore.getState().library.defaultSongEmptySlide;
    const deck = songToDeckItem(res.data, { emptySlide: empty_mode });
    set({
      activeSongSlug: res.data.slug,
      activeSong: res.data,
      activeBiblePassage: null,
      activeDeck: deck,
      activeSlideIndex: null,
      selectedSlideIndex: deck.sections.some((sec) => sec.slides.length > 0) ? 0 : null,
      statusMessage: `Loaded: ${res.data.title}`
    });

    if (options?.presentFirst) {
      get().presentSlideAt(0);
    }
  },

  setDefaultSongEmptySlide: async (mode) => {
    const res = await useSettingsStore
      .getState()
      .updateLibrarySettings({ defaultSongEmptySlide: mode });
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save empty slide setting');
      return;
    }

    const active_song = get().activeSong;
    if (active_song) {
      const deck = songToDeckItem(active_song, { emptySlide: mode });
      set({
        activeDeck: deck,
        activeSlideIndex: null,
        selectedSlideIndex: deck.sections.some((sec) => sec.slides.length > 0) ? 0 : null
      });
    }
  },

  presentBibleVerses: (verses, translation_id, translation_abbr, options) => {
    if (verses.length === 0) {
      return;
    }
    const { versesPerSlide, showVerseNumbers } = useSettingsStore.getState().library;
    const deck = versesToDeckItem(verses, {
      translationId: translation_id,
      translationAbbreviation: translation_abbr,
      versesPerSlide,
      showVerseNumbers
    });
    set({
      activeSongSlug: null,
      activeSong: null,
      activeBiblePassage: {
        translationId: translation_id,
        translationAbbreviation: translation_abbr,
        verses: [...verses]
      },
      activeDeck: deck,
      activeSlideIndex: null,
      selectedSlideIndex: deck.sections[0]?.slides.length ? 0 : null,
      statusMessage: `Loaded: ${deck.title}`
    });
    if (options?.presentFirst) {
      get().presentSlideAt(0);
    }
  },

  setBibleDisplaySettings: async (patch) => {
    const res = await useSettingsStore.getState().updateLibrarySettings(patch);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save Bible display settings');
      return;
    }

    const passage = get().activeBiblePassage;
    if (!passage) {
      return;
    }
    const { versesPerSlide, showVerseNumbers } = useSettingsStore.getState().library;
    const deck = versesToDeckItem(passage.verses, {
      translationId: passage.translationId,
      translationAbbreviation: passage.translationAbbreviation,
      versesPerSlide,
      showVerseNumbers
    });
    const total = deck.sections.reduce((acc, sec) => acc + sec.slides.length, 0);
    const prev_active = get().activeSlideIndex;
    const prev_selected = get().selectedSlideIndex;

    set({
      activeDeck: deck,
      selectedSlideIndex:
        prev_selected !== null && total > 0
          ? Math.min(prev_selected, total - 1)
          : total > 0
            ? 0
            : null
    });

    if (prev_active !== null && total > 0) {
      get().presentSlideAt(Math.min(prev_active, total - 1));
    }
  },

  queueBibleToService: (verses, translation_abbr) => {
    const ref_label = formatVerseRangeRef(verses, translation_abbr);
    if (!ref_label) {
      return;
    }
    useToastsStore.getState().pushToast({
      tone: 'info',
      title: 'Added to Service queue (M5)',
      detail: `${ref_label} will insert directly into Service Playlists in M5.`
    });
    set({ statusMessage: `Queued: ${ref_label}` });
  },

  openImportSongModal: (draft) => {
    set({
      importSongModalOpen: true,
      importSongDraft: draft ?? null
    });
  },

  closeImportSongModal: () => {
    set({
      importSongModalOpen: false,
      importSongDraft: null,
      newSongModalOpen: false,
      songPropertiesTarget: null
    });
  },

  importSong: async (input) => {
    const res = await importSongViaIpc(input);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to import song');
      return false;
    }

    const empty_mode = useSettingsStore.getState().library.defaultSongEmptySlide;
    const deck = songToDeckItem(res.data, { emptySlide: empty_mode });
    set({
      activeSongSlug: res.data.slug,
      activeSong: res.data,
      activeBiblePassage: null,
      activeDeck: deck,
      activeSlideIndex: null,
      selectedSlideIndex: deck.sections.some((sec) => sec.slides.length > 0) ? 0 : null,
      importSongModalOpen: false,
      importSongDraft: null,
      statusMessage: `Imported: ${res.data.title}`
    });

    await get().loadSongs();
    return true;
  },

  openNewSongModal: () => {
    set({ newSongModalOpen: true });
  },

  closeNewSongModal: () => {
    set({ newSongModalOpen: false });
  },

  createSong: async (input) => {
    const res = await createSongViaIpc(input);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to create song');
      return null;
    }

    const empty_mode = useSettingsStore.getState().library.defaultSongEmptySlide;
    const deck = songToDeckItem(res.data, { emptySlide: empty_mode });
    set({
      activeSongSlug: res.data.slug,
      activeSong: res.data,
      activeBiblePassage: null,
      activeDeck: deck,
      activeSlideIndex: null,
      selectedSlideIndex: deck.sections.some((sec) => sec.slides.length > 0) ? 0 : null,
      newSongModalOpen: false,
      songPropertiesTarget: res.data,
      statusMessage: `Created: ${res.data.title}`
    });

    await get().loadSongs();
    return res.data;
  },

  openSongPropertiesModal: async (slug) => {
    const summary = get().songs.find((item) => item.slug === slug);
    if (summary?.corrupt) {
      useToastsStore.getState().pushToast({
        tone: 'warning',
        title: `Cannot edit "${summary.title}"`,
        detail: summary.errorMessage ?? 'Song metadata or lyrics file is corrupt.'
      });
      return;
    }

    const current_active = get().activeSong;
    if (current_active && current_active.slug === slug) {
      set({ songPropertiesTarget: current_active });
      return;
    }

    const res = await fetchSong(slug);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, `Failed to open properties for "${slug}"`);
      return;
    }
    set({ songPropertiesTarget: res.data });
  },

  closeSongPropertiesModal: () => {
    set({ songPropertiesTarget: null });
  },

  updateSongProperties: async (input) => {
    const res = await updateSongPropertiesViaIpc(input);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to update song properties');
      return false;
    }

    if (get().activeSongSlug === res.data.slug) {
      const empty_mode = useSettingsStore.getState().library.defaultSongEmptySlide;
      const deck = songToDeckItem(res.data, { emptySlide: empty_mode });
      const total_slides = deck.sections.reduce((acc, sec) => acc + sec.slides.length, 0);
      const prev_active = get().activeSlideIndex;
      const prev_selected = get().selectedSlideIndex;

      set({
        activeSong: res.data,
        activeDeck: deck,
        activeSlideIndex:
          prev_active !== null && total_slides > 0 ? Math.min(prev_active, total_slides - 1) : null,
        selectedSlideIndex:
          prev_selected !== null && total_slides > 0
            ? Math.min(prev_selected, total_slides - 1)
            : total_slides > 0
              ? 0
              : null
      });
    }

    set({
      songPropertiesTarget: null,
      statusMessage: `Updated properties: ${res.data.title}`
    });

    await get().loadSongs();
    return true;
  },

  duplicateSong: async (slug) => {
    const res = await duplicateSongViaIpc(slug);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, `Failed to duplicate song "${slug}"`);
      return;
    }
    set({ statusMessage: `Duplicated: ${res.data.title}` });
    await get().loadSongs();
  },

  deleteSong: async (slug) => {
    const res = await deleteSongViaIpc(slug);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, `Failed to delete song "${slug}"`);
      return;
    }

    const was_active = get().activeSongSlug === slug;
    await get().loadSongs();

    if (was_active) {
      const next_valid = get().songs.find((item) => !item.corrupt);
      if (next_valid) {
        await get().selectSong(next_valid.slug);
      } else {
        set({
          activeSongSlug: null,
          activeSong: null,
          activeDeck: cloneDefaultDemoDeck(),
          activeSlideIndex: null,
          selectedSlideIndex: null,
          statusMessage: 'Ready'
        });
      }
    }
  },

  revealSong: async (slug) => {
    const res = await revealSongInFolder(slug);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to reveal song folder');
    }
  },

  setActiveDeck: (deck) => {
    set({
      activeSongSlug: null,
      activeSong: null,
      activeBiblePassage: null,
      activeDeck: deck,
      activeSlideIndex: null,
      selectedSlideIndex: deck && deck.sections.length > 0 ? 0 : null
    });
  },

  presentSlideAt: (index, options) => {
    const slides = buildFlatDeckSlides(get().activeDeck);
    if (!Number.isInteger(index) || index < 0 || index >= slides.length) {
      return;
    }

    if (get().outputLocked) {
      set({
        selectedSlideIndex: index,
        statusMessage: 'Output locked — unlock to change live slide'
      });
      return;
    }

    const target = slides[index];
    const next = slides[index + 1];
    set({
      activeSlideIndex: index,
      selectedSlideIndex: index,
      statusMessage: `Live: Slide ${index + 1}/${slides.length}`
    });
    useOutputStore.getState().presentSlide(target.content, next?.content, options);
  },

  stepSlide: (direction) => {
    if (get().outputLocked) {
      set({ statusMessage: 'Output locked — unlock to advance' });
      return;
    }

    const slides = buildFlatDeckSlides(get().activeDeck);
    const end_of_deck_action = useSettingsStore.getState().library.endOfDeckAction;
    const decision = computeNextSlideAction(
      slides,
      get().activeSlideIndex,
      direction,
      end_of_deck_action
    );

    switch (decision.action) {
      case 'present':
        get().presentSlideAt(decision.targetIndex);
        break;
      case 'clear':
        useOutputStore.getState().clearLayer('content');
        set({
          activeSlideIndex: null,
          statusMessage: 'End of deck (cleared)'
        });
        break;
      case 'advance-item':
        set({ statusMessage: 'End of deck (next service item in M5)' });
        break;
      case 'stop':
        set({ statusMessage: direction === 'prev' ? 'At first slide' : 'End of deck' });
        break;
    }
  },

  jumpToSection: (section_id) => {
    const slides = buildFlatDeckSlides(get().activeDeck);
    const target = slides.find((item) => item.sectionId === section_id);
    if (!target) {
      return;
    }
    get().presentSlideAt(target.flatIndex);
  },

  setSectionType: (section_id, type_id) => {
    const { activeDeck, activeSongSlug, activeSong } = get();
    if (!activeDeck) {
      return;
    }

    const target_section = activeDeck.sections.find((section) => section.id === section_id);
    if (!target_section) {
      return;
    }

    const next_sections = activeDeck.sections.map((section) =>
      section.id === section_id ? { ...section, type: type_id } : section
    );
    const next_active_song = activeSong
      ? {
          ...activeSong,
          sectionTypes: section_id.startsWith('sec-blank-')
            ? activeSong.sectionTypes
            : { ...(activeSong.sectionTypes ?? {}), [target_section.label]: type_id },
          sections: activeSong.sections.map((section) =>
            section.id === section_id ? { ...section, type: type_id } : section
          )
        }
      : null;

    set({
      activeDeck: { ...activeDeck, sections: next_sections },
      activeSong: next_active_song
    });

    if (
      activeSongSlug !== null &&
      !section_id.startsWith('sec-blank-') &&
      getPresenterBridge()?.setSongSectionType
    ) {
      void persistSongSectionType(activeSongSlug, target_section.label, type_id).then((res) => {
        if (!res.ok) {
          useToastsStore.getState().reportError(res.error, 'Failed to save section type');
        }
      });
    }
  },

  duplicateSlide: (slide_id) => {
    const { activeDeck, activeSlideIndex, selectedSlideIndex } = get();
    if (!activeDeck) {
      return;
    }

    const prev_slides = buildFlatDeckSlides(activeDeck);
    const existing_ids = collectSlideIds(activeDeck);
    let inserted = false;

    const next_sections = activeDeck.sections.map((section) => {
      const idx = section.slides.findIndex((slide) => slide.id === slide_id);
      if (idx === -1 || inserted) {
        return section;
      }
      inserted = true;
      const original = section.slides[idx];
      const new_id = createUniqueCopyId(original.id, existing_ids);
      const copy = cloneSlide(original, new_id);
      const next_slides_in_section = [
        ...section.slides.slice(0, idx + 1),
        copy,
        ...section.slides.slice(idx + 1)
      ];
      return { ...section, slides: next_slides_in_section };
    });

    if (!inserted) {
      return;
    }

    const next_deck: DeckItem = { ...activeDeck, sections: next_sections };
    const next_slides = buildFlatDeckSlides(next_deck);

    let next_active_index = activeSlideIndex;
    if (activeSlideIndex !== null && prev_slides[activeSlideIndex]) {
      const active_slide_id = prev_slides[activeSlideIndex].slide.id;
      const found_index = next_slides.findIndex((item) => item.slide.id === active_slide_id);
      next_active_index = found_index >= 0 ? found_index : null;
    }

    let next_selected_index = selectedSlideIndex;
    if (selectedSlideIndex !== null && prev_slides[selectedSlideIndex]) {
      const selected_slide_id = prev_slides[selectedSlideIndex].slide.id;
      const found_index = next_slides.findIndex((item) => item.slide.id === selected_slide_id);
      next_selected_index = found_index >= 0 ? found_index : null;
    }

    set({
      activeDeck: next_deck,
      activeSlideIndex: next_active_index,
      selectedSlideIndex: next_selected_index
    });
  },

  deleteSlide: (slide_id) => {
    const { activeDeck, activeSlideIndex, selectedSlideIndex } = get();
    if (!activeDeck) {
      return;
    }

    const prev_slides = buildFlatDeckSlides(activeDeck);
    let removed = false;

    const next_sections = activeDeck.sections.map((section) => {
      if (!section.slides.some((slide) => slide.id === slide_id)) {
        return section;
      }
      removed = true;
      return {
        ...section,
        slides: section.slides.filter((slide) => slide.id !== slide_id)
      };
    });

    if (!removed) {
      return;
    }

    const next_deck: DeckItem = { ...activeDeck, sections: next_sections };
    const next_slides = buildFlatDeckSlides(next_deck);

    let next_active_index: number | null = null;
    if (next_slides.length > 0 && activeSlideIndex !== null && prev_slides[activeSlideIndex]) {
      const active_slide_id = prev_slides[activeSlideIndex].slide.id;
      if (active_slide_id !== slide_id) {
        const found_index = next_slides.findIndex((item) => item.slide.id === active_slide_id);
        next_active_index = found_index >= 0 ? found_index : null;
      }
    }

    let next_selected_index: number | null = null;
    if (next_slides.length > 0 && selectedSlideIndex !== null && prev_slides[selectedSlideIndex]) {
      const selected_slide_id = prev_slides[selectedSlideIndex].slide.id;
      if (selected_slide_id === slide_id) {
        next_selected_index = Math.min(selectedSlideIndex, next_slides.length - 1);
      } else {
        const found_index = next_slides.findIndex((item) => item.slide.id === selected_slide_id);
        next_selected_index =
          found_index >= 0 ? found_index : Math.min(selectedSlideIndex, next_slides.length - 1);
      }
    }

    set({
      activeDeck: next_deck,
      activeSlideIndex: next_active_index,
      selectedSlideIndex: next_selected_index
    });
  },

  toggleOutputLock: () => {
    const next_locked = !get().outputLocked;
    set({
      outputLocked: next_locked,
      statusMessage: next_locked ? 'Output locked' : 'Output unlocked'
    });
    useOutputStore.getState().setOutput({ freeze: next_locked });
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
      statusMessage: 'Ready',
      activeDeck: cloneDefaultDemoDeck(),
      activeSlideIndex: null,
      selectedSlideIndex: null,
      outputLocked: false,
      sectionTypes: cloneDefaultSectionTypes(),
      songs: [],
      activeSongSlug: null,
      activeSong: null,
      activeBiblePassage: null,
      importSongModalOpen: false,
      importSongDraft: null,
      newSongModalOpen: false,
      songPropertiesTarget: null
    });
  }
}));

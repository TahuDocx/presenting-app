/**
 * renderer/model/stores/control-store -- Control studio workspace state and cross-store orchestrator.
 * Layer: renderer/model/stores  Rank: 4  (composes lower-rank output, settings, and toasts stores)
 * Invariant: Only Rank 4 store; orchestrates settings, output sync, deck transport, and non-blocking errors.
 */
import { create } from 'zustand';
import type { PresenterBridge } from '../../../shared/ipc';
import { parseLyricsText, songToDeckItem } from '../../../shared/lyrics';
import { applyTimerNames, withTimerName } from '../../../shared/timer-names';
import type {
  BackgroundSpec,
  BackupArchiveInfo,
  BibleVerse,
  BottomBinTabId,
  CreateBackupOptions,
  CreatePresentationInput,
  CreateSongInput,
  DeckItem,
  DisplayInfo,
  EditModeTarget,
  FontCatalog,
  ImportSongInput,
  InspectorTabId,
  LibraryChange,
  LibraryLockStatus,
  LibrarySettings,
  MachineSettings,
  MediaClickBehavior,
  MediaItem,
  MediaTranscodeProgress,
  Presentation,
  PresentationSummary,
  RecoverySessionSnapshot,
  RemoteCommand,
  RemoteServerStatus,
  SavePresentationInput,
  Section,
  SectionTypeDef,
  ServiceItem,
  ServicePlaylist,
  ServicePlaylistSummary,
  Slide,
  Song,
  SongEmptySlideMode,
  ShortcutActionId,
  ShortcutArrowPreset,
  ShortcutsConfig,
  SongSummary,
  StageLayout,
  StudioMode,
  Template,
  TemplateContentType,
  TimerOverlayPosition,
  TimerState,
  UpdateSongPropertiesInput,
  WindowsOpenState
} from '../../../shared/types';
import {
  DEFAULT_STAGE_LAYOUT,
  DEFAULT_TEMPLATE,
  resolveEmptyBackground,
  resolveLogoMedia,
  resolveMediaLoop
} from '../../../shared/types';
import {
  applyArrowPresetToShortcuts,
  createDefaultShortcutsConfig
} from '../../../shared/shortcuts';
import {
  DEFAULT_SECTION_TYPES,
  buildFlatDeckSlides,
  buildOutputDeckArrangement,
  buildOutputDeckSections,
  computeNextSlideAction
} from '../../render/group-colors';
import { applySlideOverrideToPresentation } from '../../render/slide-elements';
import type { SlideOverridePatch } from '../../render/slide-elements';
import { buildCrossItemNextPreview } from '../../render/stage-helpers';
import {
  createDefaultTimers,
  nudgeTimer,
  resetTimer,
  setTimerDurationMs,
  setTimerTargetTime,
  toggleTimerStartPause
} from '../../render/timers';
import {
  cancelMediaTranscodeViaIpc,
  copyMediaToFolderViaIpc,
  createMediaCollectionViaIpc,
  fetchMediaLibrary,
  importMediaFilesViaIpc,
  pickMediaFilesViaIpc,
  removeMediaViaIpc,
  revealMediaInFolder,
  setMediaCollectionsViaIpc,
  setMediaLoopViaIpc,
  transcodeMediaViaIpc
} from '../data/media';
import {
  createPlaylistViaIpc,
  createServiceItemId,
  deletePlaylistViaIpc,
  fetchPlaylists,
  findNextPresentableServiceItem,
  insertServiceItemAt,
  moveServiceItemInList,
  readPlaylistViaIpc,
  reorderList,
  savePlaylistViaIpc
} from '../data/playlists';
import {
  buildQuickSlideContent,
  convertSongToPresentationViaIpc,
  createPresentationViaIpc,
  deletePresentationViaIpc,
  duplicatePresentationViaIpc,
  fetchPresentation,
  fetchPresentations,
  presentationToDeckItem,
  revealPresentationInFolder,
  savePresentationViaIpc,
  setPresentationCollectionsViaIpc
} from '../data/presentations';
import {
  buildRecoverySnapshot,
  clearRecoverySessionViaIpc,
  createBackupViaIpc,
  fetchBackups,
  fetchRecoverySession,
  restoreBackupViaIpc,
  saveRecoverySessionViaIpc
} from '../data/reliability';
import {
  fetchRemoteStatus,
  regenerateRemotePinViaIpc,
  resolveRemoteInsertIndex,
  revokeRemoteSessionsViaIpc,
  selectRemoteInterfaceViaIpc,
  setRemoteEnabledViaIpc
} from '../data/remote';
import {
  formatVerseRangeRef,
  lookupBibleReferenceViaIpc,
  versesToDeckItem
} from '../data/scripture';
import type { LibrarySmartFilter } from '../data/library-filters';
import { fetchSectionTypes, persistSectionTypes } from '../data/section-types';
import { fetchShortcuts, persistShortcuts, resetShortcutsViaIpc } from '../data/shortcuts';
import { DEFAULT_FONT_CATALOG, fetchFontCatalog } from '../data/fonts';
import {
  DEFAULT_LOCK_STATUS,
  fetchLibraryLockStatus,
  overrideLibraryLockViaIpc,
  relocateLibraryFolderViaIpc
} from '../data/library';
import {
  createSongViaIpc,
  deleteSongViaIpc,
  duplicateSongViaIpc,
  fetchSong,
  fetchSongs,
  importSongViaIpc,
  markSongPresentedViaIpc,
  persistSong,
  persistSongSectionType,
  revealSongInFolder,
  setSongArrangementViaIpc,
  setSongCollectionsViaIpc,
  setSongSlideBackgroundViaIpc,
  updateSongPropertiesViaIpc
} from '../data/songs';
import {
  createBlankStageLayout,
  deleteStageLayoutViaIpc,
  duplicateStageLayoutViaIpc,
  fetchStageLayouts,
  saveStageLayoutViaIpc
} from '../data/stage';
import {
  createBlankTemplate,
  deleteTemplateViaIpc,
  duplicateTemplateViaIpc,
  fetchTemplates,
  saveTemplateViaIpc
} from '../data/templates';
import {
  confirmWindowCloseViaIpc,
  fetchDisplays,
  hasWindowsBridge,
  setConfidenceDisplayViaIpc,
  setOutputDisplayViaIpc,
  setStageDisplayViaIpc,
  toggleWindowViaIpc
} from '../data/windows';
import { useHistoryStore } from './history-store';
import { useOutputStore } from './output-store';
import type { PresentSlideOptions } from './output-store';
import { useSettingsStore } from './settings-store';
import { useToastsStore } from './toasts-store';

export type SettingsTabId =
  | 'general'
  | 'display'
  | 'media'
  | 'bible'
  | 'audio'
  | 'remote'
  | 'reliability'
  | 'shortcuts'
  | 'clicker';

export interface OutputsOpenState {
  output: boolean;
  stage: boolean;
  confidence: boolean;
}

export interface NewSongDraft {
  lyricsText: string;
  titleFallback: string;
}

export interface ActiveBiblePassage {
  translationId: string;
  translationAbbreviation: string;
  verses: BibleVerse[];
}

export interface DangerConfirmRequest {
  title: string;
  description: string;
  detail?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** When true, always prompt even if `settings.library.confirmOnDelete` is turned off. */
  alwaysPrompt?: boolean;
  onConfirm: () => void | Promise<void>;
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
  presentations: PresentationSummary[];
  activePresentationSlug: string | null;
  activePresentation: Presentation | null;
  newPresentationModalOpen: boolean;
  quickSlideOpen: boolean;
  activeBiblePassage: ActiveBiblePassage | null;
  mediaItems: MediaItem[];
  mediaCollections: string[];
  mediaActiveCollection: string;
  mediaFolder: string;
  previewMediaId: string | null;
  transcodeJobs: Record<string, MediaTranscodeProgress>;
  playlists: ServicePlaylistSummary[];
  activePlaylist: ServicePlaylist | null;
  activeServiceItemId: string | null;
  playlistSaveStatus: string;
  newSongModalOpen: boolean;
  newSongDraft: NewSongDraft | null;
  songPropertiesTarget: Song | null;
  quickEditSongTarget: Song | null;
  shortcuts: ShortcutsConfig;
  shortcutsModalOpen: boolean;
  settingsModalOpen: boolean;
  settingsActiveTab: SettingsTabId;
  pendingConfirm: DangerConfirmRequest | null;
  requestDangerConfirm: (request: DangerConfirmRequest) => void;
  requestAppClosePrompt: () => void;
  cancelDangerConfirm: () => void;
  acceptDangerConfirm: () => Promise<void>;
  libraryLock: LibraryLockStatus;
  fontCatalog: FontCatalog;
  clickerIgnoredVisible: boolean;
  clickerIgnoredCount: number;
  clickerDetectActive: boolean;
  librarySmartFilter: LibrarySmartFilter;
  libraryCollection: string | null;
  /** Song already recorded as presented for the current run; re-marked when another song goes live in between. */
  lastMarkedSongSlug: string | null;
  /** Active deck slide currently on air; restores the LIVE marker on songs and marks live Presentations. */
  liveSlide: { deckId: string; songSlug?: string; index: number } | null;
  initializeStudio: () => Promise<void>;
  setLibrarySmartFilter: (filter: LibrarySmartFilter) => void;
  setLibraryCollection: (collection: string | null) => void;
  setSongCollections: (slug: string, collections: string[]) => Promise<void>;
  handleLibraryChanged: (change: LibraryChange) => Promise<void>;
  loadShortcuts: () => Promise<void>;
  saveShortcuts: (config: ShortcutsConfig) => Promise<void>;
  setShortcutArrowPreset: (preset: ShortcutArrowPreset) => Promise<void>;
  resetShortcuts: () => Promise<void>;
  setShortcutsModalOpen: (open: boolean) => void;
  dispatchShortcutAction: (action_id: ShortcutActionId) => void;
  setLogoMedia: (logo_media: string | null) => Promise<void>;
  loadSectionTypes: () => Promise<void>;
  saveSectionTypes: (types: SectionTypeDef[]) => Promise<void>;
  loadSongs: () => Promise<void>;
  loadPresentations: () => Promise<void>;
  selectPresentation: (slug: string, options?: { presentFirst?: boolean }) => Promise<void>;
  createPresentation: (input: CreatePresentationInput) => Promise<Presentation | null>;
  savePresentation: (input: SavePresentationInput) => Promise<Presentation | null>;
  duplicatePresentation: (slug: string) => Promise<void>;
  deletePresentation: (slug: string) => Promise<void>;
  setPresentationCollections: (slug: string, collections: string[]) => Promise<void>;
  revealPresentation: (slug: string) => Promise<void>;
  convertSongToPresentation: (song_slug: string) => Promise<Presentation | null>;
  addPresentationToService: (
    presentation: PresentationSummary,
    insert_index?: number
  ) => Promise<void>;
  openNewPresentationModal: () => void;
  closeNewPresentationModal: () => void;
  openQuickSlideModal: () => void;
  closeQuickSlideModal: () => void;
  presentQuickSlide: (title: string, body: string, template_id?: string) => void;
  saveQuickSlideAsPresentation: (
    title: string,
    body: string,
    template_id?: string
  ) => Promise<Presentation | null>;
  loadMedia: () => Promise<void>;
  importMediaPaths: (file_paths: string[], collection?: string) => Promise<void>;
  pickAndImportMedia: (collection?: string) => Promise<void>;
  copyMediaToFolder: (media_id: string) => Promise<void>;
  transcodeMedia: (media_id: string, keep_original?: boolean) => Promise<void>;
  cancelMediaTranscode: (media_id: string) => Promise<void>;
  createMediaCollection: (name: string) => Promise<void>;
  setMediaItemCollections: (media_id: string, collections: string[]) => Promise<void>;
  setMediaItemLoop: (media_id: string, loop: boolean) => Promise<void>;
  revealMedia: (media_id: string) => Promise<void>;
  removeMedia: (media_id: string) => Promise<void>;
  setMediaActiveCollection: (collection: string) => void;
  setPreviewMediaId: (media_id: string | null) => void;
  setMediaClickBehavior: (behavior: MediaClickBehavior) => Promise<void>;
  presentMediaBackground: (item: MediaItem, options?: PresentSlideOptions) => void;
  playMediaAudio: (item: MediaItem) => void;
  handleMediaTranscodeProgress: (progress: MediaTranscodeProgress) => void;
  loadPlaylists: () => Promise<void>;
  openPlaylist: (id: string) => Promise<void>;
  createPlaylist: (name: string, initial_items?: ServiceItem[]) => Promise<ServicePlaylist | null>;
  renamePlaylist: (name: string) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  addSongToService: (song: SongSummary, insert_index?: number) => Promise<void>;
  addMediaToService: (item: MediaItem, insert_index?: number) => Promise<void>;
  addNoteToService: (title: string, note: string) => Promise<void>;
  selectServiceItem: (item_id: string, options?: { presentFirst?: boolean }) => Promise<void>;
  reorderServiceItem: (from_index: number, to_index: number) => Promise<void>;
  moveServiceItem: (item_id: string, direction: 'up' | 'down') => Promise<void>;
  duplicateServiceItem: (item_id: string) => Promise<void>;
  updateServiceItemNote: (item_id: string, note: string) => Promise<void>;
  removeServiceItem: (item_id: string) => Promise<void>;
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
  queueBibleToService: (
    verses: readonly BibleVerse[],
    translation_abbr: string,
    translation_id?: string,
    insert_index?: number
  ) => Promise<void>;
  importSong: (input: ImportSongInput) => Promise<boolean>;
  openNewSongModal: (draft?: NewSongDraft) => void;
  closeNewSongModal: () => void;
  createSong: (input: CreateSongInput) => Promise<Song | null>;
  openSongPropertiesModal: (slug: string) => Promise<void>;
  closeSongPropertiesModal: () => void;
  updateSongProperties: (input: UpdateSongPropertiesInput) => Promise<boolean>;
  openQuickEditModal: (slug: string) => Promise<void>;
  closeQuickEditModal: () => void;
  saveQuickEditLyrics: (slug: string, lyrics_raw: string) => Promise<boolean>;
  setSongArrangement: (slug: string, arrangement: string[] | null) => Promise<boolean>;
  setSongSlideBackground: (
    slug: string,
    slide_key: string,
    background: BackgroundSpec | null
  ) => Promise<boolean>;
  openSettingsModal: (tab?: SettingsTabId) => void;
  closeSettingsModal: () => void;
  setSettingsActiveTab: (tab: SettingsTabId) => void;
  applySettingsUpdate: (
    machine_patch: Partial<MachineSettings>,
    library_patch: Partial<LibrarySettings>
  ) => Promise<boolean>;
  loadLibraryLockStatus: () => Promise<void>;
  handleLibraryLockChanged: (status: LibraryLockStatus) => void;
  overrideLibraryLock: () => Promise<boolean>;
  relocateLibraryFolder: (library_folder: string | null) => Promise<boolean>;
  loadFontCatalog: () => Promise<void>;
  flashClickerIgnored: () => void;
  setClickerDetectActive: (active: boolean) => void;
  duplicateSong: (slug: string) => Promise<void>;
  deleteSong: (slug: string) => Promise<void>;
  revealSong: (slug: string) => Promise<void>;
  setActiveDeck: (deck: DeckItem | null) => void;
  presentSlideAt: (index: number, options?: PresentSlideOptions) => void;
  stepSlide: (direction: 'prev' | 'next' | 'next-group' | 'prev-group') => void;
  jumpToSection: (section_id: string) => void;
  setSectionType: (section_id: string, type_id: string) => void;
  duplicateSlide: (slide_id: string) => void;
  deleteSlide: (slide_id: string) => void;
  toggleOutputLock: () => void;
  setMode: (mode: StudioMode) => void;
  setViewMode: (view_mode: 'grid' | 'list') => void;
  setInspectorTab: (tab: InspectorTabId) => void;
  setLibrarySearch: (query: string) => void;
  setBottomTab: (tab: BottomBinTabId) => Promise<void>;
  toggleBottomBin: () => Promise<void>;
  setBottomBinCollapsed: (collapsed: boolean) => Promise<void>;
  toggleTheme: () => Promise<void>;
  toggleOutputWindow: (kind: 'output' | 'stage' | 'confidence') => void;
  handleWindowsState: (window_state: Partial<WindowsOpenState>) => void;
  displays: DisplayInfo[];
  loadDisplays: () => Promise<void>;
  setOutputDisplay: (display_id: string | null) => Promise<void>;
  setStageDisplay: (display_id: string | null) => Promise<void>;
  setConfidenceDisplay: (display_id: string | null) => Promise<void>;
  templates: Template[];
  editingTemplateId: string;
  editModeTarget: EditModeTarget;
  editingSlideId: string | null;
  activeTemplateOverrideId: string | null;
  stageLayouts: StageLayout[];
  activeStageLayoutId: string;
  timers: TimerState[];
  selectedTimerId: string;
  loadTemplates: () => Promise<void>;
  loadStageLayouts: () => Promise<void>;
  selectStageLayout: (layout_id: string) => void;
  createStageLayout: (name?: string) => Promise<StageLayout | null>;
  saveStageLayout: (layout: StageLayout) => Promise<StageLayout | null>;
  duplicateStageLayout: (layout_id: string) => Promise<StageLayout | null>;
  deleteStageLayout: (layout_id: string) => Promise<boolean>;
  selectTimer: (timer_id: string) => void;
  toggleTimerStartPause: (timer_id?: string) => void;
  resetTimerById: (timer_id?: string) => void;
  nudgeTimerById: (timer_id: string, delta_ms: number) => void;
  setTimerDuration: (timer_id: string, duration_ms: number) => void;
  setTimerTarget: (timer_id: string, time_text: string) => void;
  renameTimer: (timer_id: string, name: string) => void;
  updateTimerConfig: (
    timer_id: string,
    patch: Partial<
      Pick<
        TimerState,
        | 'label'
        | 'kind'
        | 'showOnOutput'
        | 'showOnStage'
        | 'allowOverrun'
        | 'elapsedThresholdMs'
        | 'clockFormat'
        | 'position'
        | 'endMessage'
      >
    >
  ) => void;
  hideTimerById: (timer_id: string) => void;
  setEditingTemplateId: (template_id: string) => void;
  setEditModeTarget: (target: EditModeTarget) => void;
  setEditingSlideId: (slide_id: string | null) => void;
  openTemplateInEditMode: (template_id: string) => void;
  openSlideEditor: (options?: { presentationSlug?: string; slideId?: string }) => Promise<void>;
  savePresentationSlideOverride: (
    slug: string,
    slide_id: string,
    patch: SlideOverridePatch
  ) => Promise<Presentation | null>;
  savePresentationSections: (slug: string, sections: Section[]) => Promise<Presentation | null>;
  createTemplate: (name?: string) => Promise<Template | null>;
  saveTemplate: (template: Template) => Promise<Template | null>;
  duplicateTemplate: (template_id: string) => Promise<Template | null>;
  deleteTemplate: (template_id: string) => Promise<boolean>;
  applyTemplateToLive: (template_id: string) => void;
  setDefaultTemplate: (content_type: TemplateContentType, template_id: string) => Promise<void>;
  setSafeAreaPct: (safe_area_pct: number) => Promise<void>;
  backupModalMode: 'backup' | 'restore' | null;
  backups: BackupArchiveInfo[];
  recoverySnapshot: RecoverySessionSnapshot | null;
  hasCheckedRecovery: boolean;
  openBackupModal: (mode: 'backup' | 'restore') => void;
  closeBackupModal: () => void;
  loadBackups: () => Promise<void>;
  createBackup: (options?: CreateBackupOptions) => Promise<BackupArchiveInfo | null>;
  restoreBackup: (zip_path: string) => Promise<boolean>;
  flushPendingAutosave: () => Promise<void>;
  saveRecoverySnapshotNow: () => Promise<void>;
  resumeRecoveredSession: () => Promise<void>;
  dismissRecoverySession: () => Promise<void>;
  remoteStatus: RemoteServerStatus | null;
  remotePopoverOpen: boolean;
  loadRemoteStatus: () => Promise<void>;
  setRemoteEnabled: (enabled: boolean) => Promise<void>;
  regenerateRemotePin: () => Promise<void>;
  revokeRemoteSessions: () => Promise<void>;
  selectRemoteInterface: (address: string) => Promise<void>;
  setRemotePopoverOpen: (open: boolean) => void;
  handleRemoteStatus: (status: RemoteServerStatus) => void;
  handleRemoteCommand: (command: RemoteCommand) => Promise<void>;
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

/** Increments on every `selectSong` call so only the newest song load is applied. */
let select_song_request_seq = 0;

/** Active timer handle clearing the transient `"Clicker ignored"` titlebar flash. */
let clicker_flash_timer: ReturnType<typeof setTimeout> | null = null;

/** Debounced Service Plan autosave state (leading + trailing coalescing over `autosaveIntervalMs`). */
const PLAYLIST_HISTORY_SCOPE = 'playlist';
let playlist_autosave_timer: ReturnType<typeof setTimeout> | null = null;
let pending_playlist_save: ServicePlaylist | null = null;
let last_playlist_save_at_ms = 0;

function cloneServiceItemDeep(item: ServiceItem): ServiceItem {
  return {
    ...item,
    ...(item.bibleRef
      ? {
          bibleRef: {
            ...item.bibleRef,
            verses: item.bibleRef.verses.map((v) => ({ ...v }))
          }
        }
      : {})
  };
}

function cloneServicePlaylistDeep(playlist: ServicePlaylist): ServicePlaylist {
  return {
    ...playlist,
    items: playlist.items.map(cloneServiceItemDeep)
  };
}

function syncPlaylistSummaryInList(
  summaries: ServicePlaylistSummary[],
  playlist: ServicePlaylist
): ServicePlaylistSummary[] {
  const exists = summaries.some((s) => s.id === playlist.id);
  const next_summary: ServicePlaylistSummary = {
    id: playlist.id,
    name: playlist.name,
    itemCount: playlist.items.length,
    updatedAt: playlist.updatedAt
  };
  return exists
    ? summaries.map((s) => (s.id === playlist.id ? next_summary : s))
    : [next_summary, ...summaries];
}

async function persistPlaylistNow(playlist: ServicePlaylist): Promise<boolean> {
  last_playlist_save_at_ms = Date.now();
  const res = await savePlaylistViaIpc(playlist);
  if (!res.ok) {
    useToastsStore.getState().reportError(res.error, 'Failed to save service playlist');
    useControlStore.setState({ playlistSaveStatus: 'Save failed' });
    return false;
  }
  const current = useControlStore.getState().activePlaylist;
  if (current && current.id === res.data.id && !pending_playlist_save) {
    useControlStore.setState((state) => ({
      activePlaylist: { ...current, updatedAt: res.data.updatedAt },
      playlists: syncPlaylistSummaryInList(state.playlists, res.data),
      playlistSaveStatus: 'Autosaved'
    }));
  } else {
    useControlStore.setState((state) => ({
      playlists: syncPlaylistSummaryInList(state.playlists, res.data)
    }));
  }
  return true;
}

async function schedulePlaylistAutosave(playlist: ServicePlaylist): Promise<void> {
  const copy = cloneServicePlaylistDeep(playlist);
  const interval_ms = Math.max(
    100,
    useSettingsStore.getState().library.autosaveIntervalMs ?? 1500
  );
  const elapsed_ms = Date.now() - last_playlist_save_at_ms;

  if (playlist_autosave_timer === null && elapsed_ms >= interval_ms) {
    pending_playlist_save = null;
    await persistPlaylistNow(copy);
    return;
  }

  pending_playlist_save = copy;
  useControlStore.setState({ playlistSaveStatus: 'Saving…' });
  if (playlist_autosave_timer !== null) {
    clearTimeout(playlist_autosave_timer);
  }
  const wait_ms = Math.max(50, interval_ms - elapsed_ms);
  playlist_autosave_timer = setTimeout(() => {
    playlist_autosave_timer = null;
    const to_save = pending_playlist_save;
    pending_playlist_save = null;
    if (to_save) {
      void persistPlaylistNow(to_save);
    }
  }, wait_ms);
}

async function applyPlaylistMutation(
  label: string,
  before: ServicePlaylist,
  after: ServicePlaylist,
  options?: {
    beforeActiveItemId?: string | null;
    afterActiveItemId?: string | null;
    statusMessage?: string;
  }
): Promise<void> {
  const before_copy = cloneServicePlaylistDeep(before);
  const after_copy = cloneServicePlaylistDeep({
    ...after,
    updatedAt: new Date().toISOString()
  });
  const before_item_id =
    options?.beforeActiveItemId !== undefined
      ? options.beforeActiveItemId
      : useControlStore.getState().activeServiceItemId;
  const after_item_id =
    options?.afterActiveItemId !== undefined ? options.afterActiveItemId : before_item_id;

  const applySnapshot = async (
    snap: ServicePlaylist,
    item_id: string | null,
    status_msg?: string
  ): Promise<void> => {
    const fresh = cloneServicePlaylistDeep(snap);
    useControlStore.setState((state) => ({
      activePlaylist: fresh,
      activeServiceItemId: item_id,
      playlists: syncPlaylistSummaryInList(state.playlists, fresh),
      ...(status_msg ? { statusMessage: status_msg } : {})
    }));
    await schedulePlaylistAutosave(fresh);
  };

  await applySnapshot(after_copy, after_item_id, options?.statusMessage);

  useHistoryStore.getState().push({
    id: `playlist-${after_copy.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    scope: PLAYLIST_HISTORY_SCOPE,
    undo: async () => {
      await applySnapshot(before_copy, before_item_id, `Undo: ${label}`);
    },
    redo: async () => {
      await applySnapshot(after_copy, after_item_id, `Redo: ${label}`);
    }
  });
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
  presentations: [],
  activePresentationSlug: null,
  activePresentation: null,
  newPresentationModalOpen: false,
  quickSlideOpen: false,
  activeBiblePassage: null,
  mediaItems: [],
  mediaCollections: ['Backgrounds', 'Foregrounds', 'Stills'],
  mediaActiveCollection: 'All Media',
  mediaFolder: '',
  previewMediaId: null,
  transcodeJobs: {},
  playlists: [],
  activePlaylist: null,
  activeServiceItemId: null,
  playlistSaveStatus: 'Ready',
  newSongModalOpen: false,
  newSongDraft: null,
  songPropertiesTarget: null,
  quickEditSongTarget: null,
  shortcuts: createDefaultShortcutsConfig('leftRight'),
  shortcutsModalOpen: false,
  settingsModalOpen: false,
  settingsActiveTab: 'general',
  pendingConfirm: null,
  libraryLock: { ...DEFAULT_LOCK_STATUS },
  fontCatalog: { bundled: [...DEFAULT_FONT_CATALOG.bundled], system: [] },
  clickerIgnoredVisible: false,
  clickerIgnoredCount: 0,
  clickerDetectActive: false,
  librarySmartFilter: { kind: 'all' },
  libraryCollection: null,
  lastMarkedSongSlug: null,
  liveSlide: null,
  displays: [],
  templates: [DEFAULT_TEMPLATE],
  editingTemplateId: DEFAULT_TEMPLATE.id,
  editModeTarget: 'template',
  editingSlideId: null,
  activeTemplateOverrideId: null,
  stageLayouts: [DEFAULT_STAGE_LAYOUT],
  activeStageLayoutId: DEFAULT_STAGE_LAYOUT.id,
  timers: createDefaultTimers(),
  selectedTimerId: 'timer-countdown',
  remoteStatus: null,
  remotePopoverOpen: false,

  setLibrarySmartFilter: (filter) => {
    set({ librarySmartFilter: filter });
  },

  setLibraryCollection: (collection) => {
    set({ libraryCollection: collection });
  },

  setSongCollections: async (slug, collections) => {
    const res = await setSongCollectionsViaIpc(slug, collections);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save song collections');
      return;
    }
    set((state) => ({
      songs: state.songs.map((item) =>
        item.slug === slug ? { ...item, collections: [...res.data.collections] } : item
      )
    }));
  },

  handleLibraryChanged: async (change) => {
    if (change.kinds.includes('templates')) {
      await get().loadTemplates();
    }
    if (change.kinds.includes('presentations')) {
      await get().loadPresentations();
      const active_pres_slug = get().activePresentationSlug;
      if (
        active_pres_slug &&
        change.paths.some((item) => item.startsWith(`presentations/${active_pres_slug}/`))
      ) {
        const pres_res = await fetchPresentation(active_pres_slug);
        if (pres_res.ok && get().activePresentationSlug === active_pres_slug) {
          set({
            activePresentation: pres_res.data,
            activeDeck: presentationToDeckItem(pres_res.data),
            statusMessage: `Reloaded from disk: ${pres_res.data.title}`
          });
        }
      }
    }
    if (!change.kinds.includes('songs')) {
      return;
    }
    await get().loadSongs();

    // Live-edit safety: an external edit refreshes the open deck only; Output keeps the projected slide
    // until the operator presents again.
    const active_slug = get().activeSongSlug;
    if (!active_slug || !change.paths.some((item) => item.startsWith(`songs/${active_slug}/`))) {
      return;
    }
    const res = await fetchSong(active_slug);
    if (!res.ok || get().activeSongSlug !== active_slug) {
      return;
    }
    const empty_mode = useSettingsStore.getState().library.defaultSongEmptySlide;
    set({
      activeSong: res.data,
      activeDeck: songToDeckItem(res.data, { emptySlide: empty_mode }),
      statusMessage: `Reloaded from disk: ${res.data.title}`
    });
  },

  initializeStudio: async () => {
    const res = await useSettingsStore.getState().loadSettings();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to load settings');
    }

    const { library, machine } = useSettingsStore.getState();
    const output_store = useOutputStore.getState();
    output_store.setEmptyBackground(
      resolveEmptyBackground(library.emptyBackground, library.logoMedia)
    );
    output_store.setLogoMedia(resolveLogoMedia(library.logoMedia));
    output_store.setBackgroundPriority(library.backgroundPriority);
    output_store.setSafeAreaPct(machine.safeAreaPct);
    if (output_store.outputState.idleOutput !== null) {
      output_store.setIdleOutput(library.initialOutput);
    }

    if (typeof getPresenterBridge()?.getShortcuts === 'function') {
      await get().loadShortcuts();
    }

    if (getPresenterBridge()?.getSectionTypes) {
      await get().loadSectionTypes();
    }
    if (getPresenterBridge()?.listSongs) {
      await get().loadSongs();
    }
    if (getPresenterBridge()?.listPresentations) {
      await get().loadPresentations();
    }
    if (getPresenterBridge()?.listMedia) {
      await get().loadMedia();
    }
    if (getPresenterBridge()?.listTemplates) {
      await get().loadTemplates();
    }
    if (getPresenterBridge()?.listPlaylists) {
      await get().loadPlaylists();
    }
    if (getPresenterBridge()?.listDisplays) {
      await get().loadDisplays();
    }
    set({ timers: applyTimerNames(get().timers, createDefaultTimers(), library.timerNames ?? {}) });
    if (output_store.outputState.timers.length === 0) {
      output_store.setTimers(get().timers);
    }
    if (getPresenterBridge()?.listStageLayouts) {
      await get().loadStageLayouts();
    }
    if (getPresenterBridge()?.getLibraryLockStatus) {
      await get().loadLibraryLockStatus();
    }
    if (getPresenterBridge()?.getRemoteStatus) {
      await get().loadRemoteStatus();
    }
    if (getPresenterBridge()?.listFonts) {
      void get().loadFontCatalog();
    }
    if (getPresenterBridge()?.getRecoverySession) {
      const recovery_res = await fetchRecoverySession();
      if (recovery_res.ok && recovery_res.data) {
        const snapshot = recovery_res.data;
        set({ recoverySnapshot: snapshot });
        if (
          snapshot.activePlaylistId &&
          get().playlists.some((pl) => pl.id === snapshot.activePlaylistId && !pl.corrupt) &&
          get().activePlaylist?.id !== snapshot.activePlaylistId
        ) {
          await get().openPlaylist(snapshot.activePlaylistId);
        }
      }
    }
    set({ hasCheckedRecovery: true });
  },

  loadShortcuts: async () => {
    const res = await fetchShortcuts();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to load keyboard shortcuts');
      return;
    }
    set({ shortcuts: res.data });
  },

  saveShortcuts: async (config) => {
    const res = await persistShortcuts(config);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save keyboard shortcuts');
      return;
    }
    set({ shortcuts: res.data });
  },

  setShortcutArrowPreset: async (preset) => {
    await get().saveShortcuts(applyArrowPresetToShortcuts(get().shortcuts, preset));
  },

  resetShortcuts: async () => {
    const res = await resetShortcutsViaIpc('leftRight');
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to reset keyboard shortcuts');
      return;
    }
    set({ shortcuts: res.data });
  },

  setShortcutsModalOpen: (open) => {
    set({ shortcutsModalOpen: open });
  },

  dispatchShortcutAction: (action_id) => {
    const output_store = useOutputStore.getState();

    switch (action_id) {
      case 'nextSlide':
        get().stepSlide('next');
        return;
      case 'prevSlide':
        get().stepSlide('prev');
        return;
      case 'nextGroup':
        get().stepSlide('next-group');
        return;
      case 'prevGroup':
        get().stepSlide('prev-group');
        return;
      case 'toggleBlack':
        output_store.toggleScreenOverride('black');
        return;
      case 'toggleLogo':
        output_store.toggleScreenOverride('logo');
        return;
      case 'toggleClear':
        output_store.toggleClearHold();
        return;
      case 'clearAll': {
        // Clear All also releases Black/Logo/Clear holds so the next slide goes straight to program.
        const prev = output_store.outputState;
        if (prev.showState !== 'program' || prev.clearHeld) {
          output_store.setOutput({ showState: 'program', clearHeld: false });
        }
        output_store.clearLayer('all');
        return;
      }
      case 'toggleBottomBin':
        void get().toggleBottomBin();
        return;
      case 'newSong':
        get().openNewSongModal();
        return;
      case 'toggleOutputWindow':
        get().toggleOutputWindow('output');
        return;
      case 'toggleStageWindow':
        get().toggleOutputWindow('stage');
        return;
      case 'toggleConfidenceWindow':
        get().toggleOutputWindow('confidence');
        return;
      case 'toggleCountdownOverlay': {
        const target =
          get().timers.find(
            (t) => t.id === get().selectedTimerId && (t.kind === 'countdown' || t.kind === 'countdownTo')
          ) ?? get().timers.find((t) => t.kind === 'countdown' || t.kind === 'countdownTo');
        if (target) {
          get().updateTimerConfig(target.id, { showOnOutput: !target.showOnOutput });
        }
        return;
      }
      case 'countdownStartPause':
        get().toggleTimerStartPause();
        return;
      case 'countdownReset':
        get().resetTimerById();
        return;
      case 'quickTextSlide':
        get().openQuickSlideModal();
        return;
      default: {
        // jumpSection1..9: Nth section start in deck (arrangement) order; missing sections are a no-op.
        const section_number = Number(action_id.slice('jumpSection'.length));
        const section_starts = buildFlatDeckSlides(get().activeDeck).filter(
          (item) => item.isSectionStart
        );
        const target = section_starts[section_number - 1];
        if (target) {
          get().presentSlideAt(target.flatIndex);
        }
      }
    }
  },

  setLogoMedia: async (logo_media) => {
    const res = await useSettingsStore.getState().updateLibrarySettings({ logoMedia: logo_media });
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save logo media');
      return;
    }
    const { library } = useSettingsStore.getState();
    const output_store = useOutputStore.getState();
    output_store.setLogoMedia(resolveLogoMedia(logo_media));
    output_store.setEmptyBackground(resolveEmptyBackground(library.emptyBackground, logo_media));
    set({ statusMessage: logo_media ? 'Logo media set' : 'Logo media cleared' });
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

  loadPresentations: async () => {
    const res = await fetchPresentations();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to load presentations');
      return;
    }
    set({ presentations: res.data.presentations });
    if (res.data.corruptCount > 0) {
      useToastsStore.getState().pushToast({
        tone: 'warning',
        title: `${res.data.corruptCount} presentation file(s) flagged`,
        detail: 'Corrupt presentation entries were skipped without blocking the library.'
      });
    }
  },

  selectPresentation: async (slug, options) => {
    const res = await fetchPresentation(slug);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, `Failed to open presentation "${slug}"`);
      return;
    }
    const deck = presentationToDeckItem(res.data);
    set({
      activeSongSlug: null,
      activeSong: null,
      activePresentationSlug: res.data.slug,
      activePresentation: res.data,
      activeBiblePassage: null,
      activeDeck: deck,
      activeTemplateOverrideId: res.data.defaultTemplate ?? null,
      activeSlideIndex: null,
      selectedSlideIndex: deck.sections.some((sec) => sec.slides.length > 0) ? 0 : null,
      statusMessage: `Loaded: ${res.data.title}`
    });
    if (options?.presentFirst) {
      get().presentSlideAt(0);
    }
  },

  createPresentation: async (input) => {
    const res = await createPresentationViaIpc(input);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to create presentation');
      return null;
    }
    await get().loadPresentations();
    await get().selectPresentation(res.data.slug);
    set({
      newPresentationModalOpen: false,
      statusMessage: `Created presentation: ${res.data.title}`
    });
    return res.data;
  },

  savePresentation: async (input) => {
    const res = await savePresentationViaIpc(input);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save presentation');
      return null;
    }
    await get().loadPresentations();
    if (get().activePresentationSlug === res.data.slug) {
      set({
        activePresentation: res.data,
        activeDeck: presentationToDeckItem(res.data),
        activeTemplateOverrideId: res.data.defaultTemplate ?? null,
        statusMessage: `Saved presentation: ${res.data.title}`
      });
    }
    return res.data;
  },

  duplicatePresentation: async (slug) => {
    const res = await duplicatePresentationViaIpc(slug);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to duplicate presentation');
      return;
    }
    await get().loadPresentations();
    set({ statusMessage: `Duplicated: ${res.data.title}` });
  },

  deletePresentation: async (slug) => {
    const res = await deletePresentationViaIpc(slug);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to delete presentation');
      return;
    }
    const was_active = get().activePresentationSlug === slug;
    await get().loadPresentations();
    if (was_active) {
      set({
        activePresentationSlug: null,
        activePresentation: null,
        activeDeck: null,
        activeSlideIndex: null,
        selectedSlideIndex: null
      });
    }
    set({ statusMessage: 'Deleted presentation' });
  },

  setPresentationCollections: async (slug, collections) => {
    const res = await setPresentationCollectionsViaIpc(slug, collections);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save presentation collections');
      return;
    }
    set((state) => ({
      presentations: state.presentations.map((item) =>
        item.slug === slug ? { ...item, collections: [...res.data.collections] } : item
      ),
      activePresentation:
        state.activePresentationSlug === slug ? res.data : state.activePresentation
    }));
  },

  revealPresentation: async (slug) => {
    const res = await revealPresentationInFolder(slug);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to reveal presentation folder');
    }
  },

  convertSongToPresentation: async (song_slug) => {
    const res = await convertSongToPresentationViaIpc(song_slug);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to convert song to presentation');
      return null;
    }
    await get().loadPresentations();
    await get().selectPresentation(res.data.slug);
    await get().setBottomTab('presentations');
    set({ statusMessage: `Converted to presentation: ${res.data.title}` });
    return res.data;
  },

  addPresentationToService: async (presentation, insert_index) => {
    if (presentation.corrupt) {
      return;
    }
    const item: ServiceItem = {
      id: createServiceItemId(),
      kind: 'presentation',
      title: presentation.title,
      subtitle: `${presentation.slideCount} slides`,
      presentationSlug: presentation.slug
    };
    const target = get().activePlaylist;
    if (!target) {
      await get().createPlaylist('Sunday Service', [item]);
      return;
    }
    const updated: ServicePlaylist = {
      ...target,
      items: insertServiceItemAt(target.items, item, insert_index)
    };
    await applyPlaylistMutation(`Add ${presentation.title} to Service`, target, updated, {
      statusMessage: `Added to service: ${presentation.title}`
    });
  },

  openNewPresentationModal: () => {
    set({ newPresentationModalOpen: true });
  },

  closeNewPresentationModal: () => {
    set({ newPresentationModalOpen: false });
  },

  openQuickSlideModal: () => {
    set({ quickSlideOpen: true });
  },

  closeQuickSlideModal: () => {
    set({ quickSlideOpen: false });
  },

  presentQuickSlide: (title, body, template_id) => {
    const content = buildQuickSlideContent({ title, body });
    if (content.lines.length === 0) {
      return;
    }
    const resolved_template = template_id
      ? get().templates.find((tpl) => tpl.id === template_id)
      : get().templates.find(
          (tpl) => tpl.id === useSettingsStore.getState().library.defaultTemplates.presentation
        );
    useOutputStore.getState().presentSlide(content, undefined, {
      releaseClear: true,
      template: resolved_template
    });
    set({
      quickSlideOpen: false,
      statusMessage: `Quick Slide live: ${content.title ?? 'Untitled'}`
    });
  },

  saveQuickSlideAsPresentation: async (title, body, template_id) => {
    const content = buildQuickSlideContent({ title, body });
    if (content.lines.length === 0) {
      return null;
    }
    const created = await get().createPresentation({
      title: content.title || 'Quick Slide',
      tags: ['Quick Slide'],
      defaultTemplate: template_id || undefined,
      slides: [{ sectionLabel: 'Quick Slide', title: title.trim() || undefined, body: body.trim() || undefined }]
    });
    if (created) {
      set({ quickSlideOpen: false });
    }
    return created;
  },

  loadMedia: async () => {
    const res = await fetchMediaLibrary();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to load media library');
      return;
    }
    set({
      mediaItems: res.data.items,
      mediaCollections: res.data.collections,
      mediaFolder: res.data.mediaFolder
    });
  },

  importMediaPaths: async (file_paths, collection) => {
    if (file_paths.length === 0) {
      return;
    }
    const res = await importMediaFilesViaIpc(file_paths, collection);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to import media files');
      return;
    }
    const { snapshot, imported } = res.data;
    set({
      mediaItems: snapshot.items,
      mediaCollections: snapshot.collections,
      mediaFolder: snapshot.mediaFolder,
      statusMessage: `Imported ${imported.length} media item(s)`
    });

    const outside_count = imported.filter((item) => item.isOutsideMediaFolder).length;
    if (outside_count > 0) {
      useToastsStore.getState().pushToast({
        tone: 'warning',
        title: `${outside_count} media file(s) outside Media Folder`,
        detail: 'Use "Copy into Media Folder" if moving libraries between computers.'
      });
    }
  },

  pickAndImportMedia: async (collection) => {
    const pick_res = await pickMediaFilesViaIpc();
    if (!pick_res.ok) {
      useToastsStore.getState().reportError(pick_res.error, 'Failed to open file picker');
      return;
    }
    if (pick_res.data.length === 0) {
      return;
    }
    await get().importMediaPaths(pick_res.data, collection);
  },

  copyMediaToFolder: async (media_id) => {
    const res = await copyMediaToFolderViaIpc(media_id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to copy media into Media Folder');
      return;
    }
    set({
      mediaItems: res.data.items,
      mediaCollections: res.data.collections,
      mediaFolder: res.data.mediaFolder,
      statusMessage: 'Copied media into Media Folder'
    });
  },

  transcodeMedia: async (media_id, keep_original = false) => {
    set((state) => ({
      transcodeJobs: {
        ...state.transcodeJobs,
        [media_id]: { mediaId: media_id, status: 'running', percent: 0 }
      }
    }));
    const res = await transcodeMediaViaIpc(media_id, keep_original);
    set((state) => {
      const next_jobs = { ...state.transcodeJobs };
      delete next_jobs[media_id];
      return { transcodeJobs: next_jobs };
    });
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Media transcode failed');
      return;
    }
    set({
      mediaItems: res.data.items,
      mediaCollections: res.data.collections,
      mediaFolder: res.data.mediaFolder,
      statusMessage: 'Transcode to MP4 complete'
    });
  },

  cancelMediaTranscode: async (media_id) => {
    const res = await cancelMediaTranscodeViaIpc(media_id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to cancel transcode');
      return;
    }
    set((state) => {
      const next_jobs = { ...state.transcodeJobs };
      delete next_jobs[media_id];
      return { transcodeJobs: next_jobs, statusMessage: 'Transcode cancelled' };
    });
  },

  createMediaCollection: async (name) => {
    const res = await createMediaCollectionViaIpc(name);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to create media collection');
      return;
    }
    set({
      mediaItems: res.data.items,
      mediaCollections: res.data.collections,
      mediaFolder: res.data.mediaFolder
    });
  },

  setMediaItemCollections: async (media_id, collections) => {
    const res = await setMediaCollectionsViaIpc(media_id, collections);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to assign media collections');
      return;
    }
    set({
      mediaItems: res.data.items,
      mediaCollections: res.data.collections,
      mediaFolder: res.data.mediaFolder
    });
  },

  revealMedia: async (media_id) => {
    const res = await revealMediaInFolder(media_id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to reveal media file');
    }
  },

  removeMedia: async (media_id) => {
    const res = await removeMediaViaIpc(media_id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to remove media item');
      return;
    }
    set((state) => ({
      mediaItems: res.data.items,
      mediaCollections: res.data.collections,
      mediaFolder: res.data.mediaFolder,
      previewMediaId: state.previewMediaId === media_id ? null : state.previewMediaId,
      statusMessage: 'Removed media reference'
    }));
  },

  setMediaItemLoop: async (media_id, loop) => {
    const res = await setMediaLoopViaIpc(media_id, loop);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to update media loop');
      return;
    }
    const updated_item = res.data.items.find((item) => item.id === media_id);
    set({
      mediaItems: res.data.items,
      mediaCollections: res.data.collections,
      mediaFolder: res.data.mediaFolder,
      statusMessage: updated_item
        ? `${loop ? 'Loop enabled' : 'Loop disabled'}: ${updated_item.name}`
        : loop
          ? 'Loop enabled'
          : 'Loop disabled'
    });
    if (!updated_item) {
      return;
    }
    const output_store = useOutputStore.getState();
    const { background, audio } = output_store.outputState;
    if (
      updated_item.kind === 'video' &&
      background?.kind === 'video' &&
      background.src === updated_item.mediaUrl
    ) {
      output_store.setOutput({ background: { ...background, loop } });
    } else if (updated_item.kind === 'audio' && audio.src === updated_item.mediaUrl) {
      output_store.setOutput({ audio: { ...audio, loop } });
    }
  },

  setMediaActiveCollection: (collection) => {
    set({ mediaActiveCollection: collection });
  },

  setPreviewMediaId: (media_id) => {
    set({ previewMediaId: media_id });
  },

  setMediaClickBehavior: async (behavior) => {
    const res = await useSettingsStore
      .getState()
      .updateLibrarySettings({ mediaClickBehavior: behavior });
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save media click behavior');
    }
  },

  presentMediaBackground: (item, options) => {
    if (get().outputLocked) {
      set({ statusMessage: 'Output locked — unlock to change live background' });
      return;
    }
    if (item.kind === 'audio') {
      get().playMediaAudio(item);
      return;
    }
    useOutputStore.getState().setBackground(
      {
        kind: item.kind,
        src: item.mediaUrl,
        fit: 'cover',
        muted: true,
        loop: resolveMediaLoop(item)
      },
      options
    );
    set({ statusMessage: `Live Background: ${item.name}` });
  },

  playMediaAudio: (item) => {
    if (get().outputLocked) {
      set({ statusMessage: 'Output locked — unlock to change audio' });
      return;
    }
    const prev_audio = useOutputStore.getState().outputState.audio;
    const is_same_playing = prev_audio.src === item.mediaUrl && prev_audio.status === 'playing';
    useOutputStore.getState().setOutput({
      audio: {
        src: item.mediaUrl,
        status: is_same_playing ? 'paused' : 'playing',
        volume: prev_audio.volume,
        loop: resolveMediaLoop(item)
      },
      cleared: {
        ...useOutputStore.getState().outputState.cleared,
        audio: false
      }
    });
    set({
      statusMessage: `${is_same_playing ? 'Paused Audio' : 'Playing Audio'}: ${item.name}`
    });
  },

  handleMediaTranscodeProgress: (progress) => {
    set((state) => {
      if (
        progress.status === 'completed' ||
        progress.status === 'cancelled' ||
        progress.status === 'error'
      ) {
        const next_jobs = { ...state.transcodeJobs };
        delete next_jobs[progress.mediaId];
        return { transcodeJobs: next_jobs };
      }
      return {
        transcodeJobs: {
          ...state.transcodeJobs,
          [progress.mediaId]: progress
        }
      };
    });
  },

  loadPlaylists: async () => {
    const res = await fetchPlaylists();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to load service playlists');
      return;
    }
    set({ playlists: res.data.playlists });
    if (res.data.corruptCount > 0) {
      useToastsStore.getState().pushToast({
        tone: 'warning',
        title: `${res.data.corruptCount} playlist file(s) flagged`,
        detail: 'Corrupt playlist files were skipped without blocking service planning.'
      });
    }

    const { library, machine } = useSettingsStore.getState();
    const valid_playlists = res.data.playlists.filter((pl) => !pl.corrupt);
    if (library.reopenLastOnStartup && valid_playlists.length > 0 && !get().activePlaylist) {
      const preferred_id =
        machine.lastPlaylistId && valid_playlists.some((pl) => pl.id === machine.lastPlaylistId)
          ? machine.lastPlaylistId
          : valid_playlists[0].id;
      await get().openPlaylist(preferred_id);
    }
  },

  openPlaylist: async (id) => {
    await get().flushPendingAutosave();
    const res = await readPlaylistViaIpc(id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, `Failed to open service playlist "${id}"`);
      return;
    }
    if (get().activePlaylist?.id !== res.data.id) {
      useHistoryStore.getState().clearScope(PLAYLIST_HISTORY_SCOPE);
    }
    set({
      activePlaylist: res.data,
      activeServiceItemId: null,
      playlistSaveStatus: 'Saved'
    });
    if (getPresenterBridge()?.saveMachineSettings) {
      void useSettingsStore.getState().updateMachineSettings({ lastPlaylistId: res.data.id });
    }
  },

  createPlaylist: async (name, initial_items = []) => {
    await get().flushPendingAutosave();
    const res = await createPlaylistViaIpc(name, initial_items);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to create service playlist');
      return null;
    }
    useHistoryStore.getState().clearScope(PLAYLIST_HISTORY_SCOPE);
    set({
      activePlaylist: res.data,
      activeServiceItemId: null,
      playlistSaveStatus: 'Saved',
      statusMessage: `Created service: ${res.data.name}`
    });
    if (getPresenterBridge()?.saveMachineSettings) {
      void useSettingsStore.getState().updateMachineSettings({ lastPlaylistId: res.data.id });
    }
    const list_res = await fetchPlaylists();
    if (list_res.ok) {
      set({ playlists: list_res.data.playlists });
    }
    return res.data;
  },

  renamePlaylist: async (name) => {
    const current = get().activePlaylist;
    const trimmed = name.trim();
    if (!current || !trimmed || trimmed === current.name) {
      return;
    }
    await applyPlaylistMutation(`Rename Service to "${trimmed}"`, current, {
      ...current,
      name: trimmed
    }, {
      statusMessage: `Renamed service: ${trimmed}`
    });
  },

  deletePlaylist: async (id) => {
    await get().flushPendingAutosave();
    const res = await deletePlaylistViaIpc(id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to delete service playlist');
      return;
    }
    const was_active = get().activePlaylist?.id === id;
    if (was_active) {
      useHistoryStore.getState().clearScope(PLAYLIST_HISTORY_SCOPE);
    }
    const list_res = await fetchPlaylists();
    const next_playlists = list_res.ok ? list_res.data.playlists : [];
    set({
      playlists: next_playlists,
      ...(was_active ? { activePlaylist: null, activeServiceItemId: null } : {})
    });
    if (was_active) {
      const next_valid = next_playlists.find((pl) => !pl.corrupt);
      if (next_valid) {
        await get().openPlaylist(next_valid.id);
      } else if (getPresenterBridge()?.saveMachineSettings) {
        void useSettingsStore.getState().updateMachineSettings({ lastPlaylistId: null });
      }
    }
  },

  addSongToService: async (song, insert_index) => {
    if (song.corrupt) {
      return;
    }
    const item: ServiceItem = {
      id: createServiceItemId(),
      kind: 'song',
      title: song.title,
      subtitle: [song.key ? `Key ${song.key}` : '', `${song.slideCount} slides`]
        .filter(Boolean)
        .join(' · '),
      songSlug: song.slug
    };

    let target = get().activePlaylist;
    if (!target) {
      target = await get().createPlaylist('Sunday Service', [item]);
      return;
    }
    const updated: ServicePlaylist = {
      ...target,
      items: insertServiceItemAt(target.items, item, insert_index)
    };
    await applyPlaylistMutation(`Add ${song.title} to Service`, target, updated, {
      statusMessage: `Added to service: ${song.title}`
    });
  },

  addMediaToService: async (media_item, insert_index) => {
    const item: ServiceItem = {
      id: createServiceItemId(),
      kind: media_item.kind === 'audio' ? 'audio' : 'media',
      title: media_item.name,
      subtitle:
        media_item.kind === 'image' ? 'Image' : media_item.kind === 'audio' ? 'Audio' : 'Video',
      mediaId: media_item.id,
      mediaKind: media_item.kind,
      mediaSrc: media_item.mediaUrl,
      mediaName: media_item.name,
      durationSec: media_item.durationSec
    };

    let target = get().activePlaylist;
    if (!target) {
      target = await get().createPlaylist('Sunday Service', [item]);
      return;
    }
    const updated: ServicePlaylist = {
      ...target,
      items: insertServiceItemAt(target.items, item, insert_index)
    };
    await applyPlaylistMutation(`Add ${media_item.name} to Service`, target, updated, {
      statusMessage: `Added to service: ${media_item.name}`
    });
  },

  addNoteToService: async (title, note) => {
    const trimmed_title = title.trim() || 'Service Note';
    const item: ServiceItem = {
      id: createServiceItemId(),
      kind: 'note',
      title: trimmed_title,
      subtitle: 'Op only',
      note: note.trim() || undefined
    };

    let target = get().activePlaylist;
    if (!target) {
      target = await get().createPlaylist('Sunday Service', [item]);
      return;
    }
    const updated: ServicePlaylist = {
      ...target,
      items: [...target.items, item]
    };
    await applyPlaylistMutation(`Add Note "${trimmed_title}"`, target, updated, {
      statusMessage: `Added note: ${trimmed_title}`
    });
  },

  selectServiceItem: async (item_id, options) => {
    const playlist = get().activePlaylist;
    const item = playlist?.items.find((entry) => entry.id === item_id);
    if (!item) {
      return;
    }

    set({ activeServiceItemId: item.id });

    if (item.kind === 'song' && item.songSlug) {
      await get().selectSong(item.songSlug, options);
      return;
    }

    if (item.kind === 'presentation' && item.presentationSlug) {
      await get().selectPresentation(item.presentationSlug, options);
      return;
    }

    if (item.kind === 'verse' && item.bibleRef && item.bibleRef.verses.length > 0) {
      get().presentBibleVerses(
        item.bibleRef.verses,
        item.bibleRef.translationId,
        item.bibleRef.translationAbbreviation,
        options
      );
      return;
    }

    if ((item.kind === 'media' || item.kind === 'audio') && item.mediaSrc) {
      const matched = item.mediaId
        ? get().mediaItems.find((m) => m.id === item.mediaId)
        : undefined;
      const media_click_behavior = useSettingsStore.getState().library.mediaClickBehavior;
      const should_present =
        Boolean(options?.presentFirst) || media_click_behavior === 'singleClickShow';

      if (matched) {
        set({ previewMediaId: matched.id });
      }

      if (!should_present) {
        const layout = useSettingsStore.getState().machine.workspaceLayout;
        if (layout.activeBottomTab !== 'media' || layout.bottomBinCollapsed) {
          void useSettingsStore.getState().updateWorkspaceLayout({
            activeBottomTab: 'media',
            bottomBinCollapsed: false
          });
        }
        set({ statusMessage: `Preview media: ${item.title}` });
        return;
      }

      if (item.kind === 'audio' || item.mediaKind === 'audio') {
        get().playMediaAudio(
          matched ?? {
            id: item.mediaId ?? item.id,
            name: item.mediaName ?? item.title,
            filePath: item.mediaSrc,
            mediaUrl: item.mediaSrc,
            kind: 'audio',
            collections: [],
            sizeBytes: 0,
            codecStatus: 'native',
            isOutsideMediaFolder: false,
            missingOnDisk: false,
            addedAt: ''
          }
        );
        return;
      }

      // Changing a media background from Service Plan keeps Clear mode active (only lyrics stay cleared).
      if (matched) {
        get().presentMediaBackground(matched);
      } else {
        useOutputStore.getState().setBackground({
          kind: item.mediaKind === 'image' ? 'image' : 'video',
          src: item.mediaSrc,
          fit: 'cover',
          muted: true,
          loop: true
        });
      }
      return;
    }

    if (item.kind === 'note') {
      set({ statusMessage: `Note: ${item.title}` });
    }
  },

  reorderServiceItem: async (from_index, to_index) => {
    const current = get().activePlaylist;
    if (!current || from_index === to_index) {
      return;
    }
    const next_items = reorderList(current.items, from_index, to_index);
    const updated: ServicePlaylist = { ...current, items: next_items };
    await applyPlaylistMutation('Reorder Service Plan', current, updated);
  },

  moveServiceItem: async (item_id, direction) => {
    const current = get().activePlaylist;
    if (!current) {
      return;
    }
    const next_items = moveServiceItemInList(current.items, item_id, direction);
    if (next_items.every((item, idx) => item.id === current.items[idx]?.id)) {
      return;
    }
    const updated: ServicePlaylist = { ...current, items: next_items };
    await applyPlaylistMutation(`Move Service Item ${direction === 'up' ? 'Up' : 'Down'}`, current, updated);
  },

  duplicateServiceItem: async (item_id) => {
    const current = get().activePlaylist;
    if (!current) {
      return;
    }
    const idx = current.items.findIndex((entry) => entry.id === item_id);
    if (idx === -1) {
      return;
    }
    const original = current.items[idx];
    const copy: ServiceItem = {
      ...cloneServiceItemDeep(original),
      id: createServiceItemId()
    };
    const next_items = [...current.items.slice(0, idx + 1), copy, ...current.items.slice(idx + 1)];
    await applyPlaylistMutation(`Duplicate "${original.title}"`, current, {
      ...current,
      items: next_items
    });
  },

  updateServiceItemNote: async (item_id, note) => {
    const current = get().activePlaylist;
    if (!current) {
      return;
    }
    const target_item = current.items.find((item) => item.id === item_id);
    if (!target_item) {
      return;
    }
    const trimmed = note.trim();
    const next_note = trimmed || undefined;
    if (target_item.note === next_note) {
      return;
    }
    const next_items = current.items.map((item) =>
      item.id === item_id ? { ...item, note: next_note } : item
    );
    await applyPlaylistMutation(`Edit Note on "${target_item.title}"`, current, {
      ...current,
      items: next_items
    });
  },

  removeServiceItem: async (item_id) => {
    const current = get().activePlaylist;
    if (!current) {
      return;
    }
    const removed_item = current.items.find((item) => item.id === item_id);
    if (!removed_item) {
      return;
    }
    const next_items = current.items.filter((item) => item.id !== item_id);
    const prev_active_id = get().activeServiceItemId;
    await applyPlaylistMutation(
      `Remove "${removed_item.title}" from Service`,
      current,
      { ...current, items: next_items },
      {
        beforeActiveItemId: prev_active_id,
        afterActiveItemId: prev_active_id === item_id ? null : prev_active_id
      }
    );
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

    // Latest call wins: a double-click fires click, click, dblclick; a slower plain-select load finishing after
    // the present-first one must not reset the live slide (Next would re-present instead of advancing).
    select_song_request_seq += 1;
    const request_seq = select_song_request_seq;
    const res = await fetchSong(slug);
    if (request_seq !== select_song_request_seq) {
      return;
    }
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, `Failed to open song "${slug}"`);
      return;
    }

    const empty_mode = useSettingsStore.getState().library.defaultSongEmptySlide;
    const deck = songToDeckItem(res.data, { emptySlide: empty_mode });
    // Reopening the song that is on air (single click, or back from previewing another song) keeps its LIVE slide.
    const live_slide = get().liveSlide;
    const restored_index =
      live_slide?.songSlug === res.data.slug && live_slide.index < buildFlatDeckSlides(deck).length
        ? live_slide.index
        : null;
    set({
      activeSongSlug: res.data.slug,
      activeSong: res.data,
      activePresentationSlug: null,
      activePresentation: null,
      activeBiblePassage: null,
      activeDeck: deck,
      activeTemplateOverrideId: null,
      activeSlideIndex: restored_index,
      selectedSlideIndex:
        restored_index ?? (deck.sections.some((sec) => sec.slides.length > 0) ? 0 : null),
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
      activePresentationSlug: null,
      activePresentation: null,
      activeBiblePassage: {
        translationId: translation_id,
        translationAbbreviation: translation_abbr,
        verses: [...verses]
      },
      activeDeck: deck,
      activeTemplateOverrideId: null,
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

  queueBibleToService: async (verses, translation_abbr, translation_id, insert_index) => {
    const ref_label = formatVerseRangeRef(verses, translation_abbr);
    if (!ref_label) {
      return;
    }
    const raw_ref = formatVerseRangeRef(verses);
    const resolved_translation_id =
      translation_id ?? (translation_abbr.trim().toLowerCase() || 'kjv');
    const bridge = getPresenterBridge();
    if (!bridge?.savePlaylist) {
      useToastsStore.getState().pushToast({
        tone: 'info',
        title: 'Added to Service queue',
        detail: ref_label
      });
      set({ statusMessage: `Queued: ${ref_label}` });
      return;
    }

    const item: ServiceItem = {
      id: createServiceItemId(),
      kind: 'verse',
      title: raw_ref,
      subtitle: `${translation_abbr} · ${verses.length} verse${verses.length === 1 ? '' : 's'}`,
      bibleRef: {
        translationId: resolved_translation_id,
        translationAbbreviation: translation_abbr,
        reference: raw_ref,
        verses: verses.map((v) => ({ ...v }))
      }
    };

    let target = get().activePlaylist;
    if (!target) {
      target = await get().createPlaylist('Sunday Service', [item]);
      return;
    }
    await applyPlaylistMutation(
      `Add ${ref_label} to Service`,
      target,
      { ...target, items: insertServiceItemAt(target.items, item, insert_index) },
      { statusMessage: `Added to service: ${ref_label}` }
    );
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
      activePresentationSlug: null,
      activePresentation: null,
      activeBiblePassage: null,
      activeDeck: deck,
      activeSlideIndex: null,
      selectedSlideIndex: deck.sections.some((sec) => sec.slides.length > 0) ? 0 : null,
      newSongModalOpen: false,
      newSongDraft: null,
      statusMessage: `Imported: ${res.data.title}`
    });

    await get().loadSongs();
    return true;
  },

  openNewSongModal: (draft) => {
    set({
      newSongModalOpen: true,
      newSongDraft: draft ?? null
    });
  },

  closeNewSongModal: () => {
    set({
      newSongModalOpen: false,
      newSongDraft: null
    });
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
      activePresentationSlug: null,
      activePresentation: null,
      activeBiblePassage: null,
      activeDeck: deck,
      activeSlideIndex: null,
      selectedSlideIndex: deck.sections.some((sec) => sec.slides.length > 0) ? 0 : null,
      newSongModalOpen: false,
      newSongDraft: null,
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
      activePresentationSlug: null,
      activePresentation: null,
      activeBiblePassage: null,
      activeDeck: deck,
      activeTemplateOverrideId: null,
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
    const active_playlist = get().activePlaylist;
    const next_service_item = active_playlist
      ? findNextPresentableServiceItem(active_playlist.items, get().activeServiceItemId)
      : null;
    const { nextPreview: next_preview, nextItemTitle: next_item_title } =
      buildCrossItemNextPreview({
        flatSlides: slides,
        currentIndex: index,
        crossItemNext: useSettingsStore.getState().library.crossItemNext,
        nextServiceItem: next_service_item
      });
    const deck_kind = get().activeDeck?.kind;
    const content_type: TemplateContentType =
      deck_kind === 'bible'
        ? 'scripture'
        : deck_kind === 'presentation'
          ? 'presentation'
          : 'song';
    const preferred_template_id =
      get().activeTemplateOverrideId ??
      useSettingsStore.getState().library.defaultTemplates[content_type];
    const resolved_template =
      options?.template ?? get().templates.find((tpl) => tpl.id === preferred_template_id);
    set({
      activeSlideIndex: index,
      selectedSlideIndex: index,
      statusMessage: `Live: Slide ${index + 1}/${slides.length}`
    });
    const active_deck_now = get().activeDeck;
    const active_song_now = get().activeSong;
    const deck_sections = buildOutputDeckSections(
      active_deck_now,
      get().sectionTypes,
      index
    );
    const deck_arrangement =
      active_deck_now?.kind === 'song' &&
      active_song_now &&
      active_deck_now.id === active_song_now.slug
        ? buildOutputDeckArrangement(active_song_now, get().sectionTypes, get().libraryLock.readOnly)
        : null;
    useOutputStore.getState().presentSlide(target.content, next_preview, {
      ...options,
      template: resolved_template,
      nextItemTitle: next_item_title,
      deckSections: deck_sections,
      deckArrangement: deck_arrangement
    });

    const live_song_slug = get().activeSongSlug;
    const active_deck_id = get().activeDeck?.id;
    set({
      liveSlide: active_deck_id
        ? {
            deckId: active_deck_id,
            ...(live_song_slug ? { songSlug: live_song_slug } : {}),
            index
          }
        : null
    });
    if (live_song_slug && live_song_slug !== get().lastMarkedSongSlug) {
      set({ lastMarkedSongSlug: live_song_slug });
      void markSongPresentedViaIpc(live_song_slug).then((res) => {
        if (!res.ok) {
          return;
        }
        set((state) => ({
          songs: state.songs.map((item) =>
            item.slug === live_song_slug
              ? { ...item, lastPresentedAt: res.data.lastPresentedAt }
              : item
          )
        }));
      });
    }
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
          liveSlide: null,
          statusMessage: 'End of deck (cleared)'
        });
        break;
      case 'advance-item': {
        const playlist = get().activePlaylist;
        const next_item = playlist
          ? findNextPresentableServiceItem(playlist.items, get().activeServiceItemId)
          : null;
        if (next_item) {
          void get().selectServiceItem(next_item.id, { presentFirst: true });
          set({ statusMessage: `Advanced to: ${next_item.title}` });
        } else {
          set({ statusMessage: 'End of service playlist' });
        }
        break;
      }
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
    if (mode === 'edit') {
      const state = get();
      if (state.activeDeck?.kind === 'presentation' && state.activePresentation) {
        const flat_slides = buildFlatDeckSlides(state.activeDeck);
        const existing_id = state.editingSlideId;
        const has_existing =
          existing_id !== null && flat_slides.some((item) => item.slide.id === existing_id);
        const selected_slide_id =
          state.selectedSlideIndex !== null
            ? (flat_slides[state.selectedSlideIndex]?.slide.id ?? null)
            : null;
        set({
          mode,
          editModeTarget: 'slide',
          editingSlideId: has_existing
            ? existing_id
            : (selected_slide_id ?? flat_slides[0]?.slide.id ?? null)
        });
        return;
      }
      set({ mode, editModeTarget: 'template' });
      return;
    }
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

  setBottomTab: async (tab) => {
    const res = await useSettingsStore
      .getState()
      .updateWorkspaceLayout({ activeBottomTab: tab, bottomBinCollapsed: false });
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save workspace layout');
    }
  },

  toggleBottomBin: async () => {
    const current_collapsed =
      useSettingsStore.getState().machine.workspaceLayout.bottomBinCollapsed;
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
    // Audience Output (M7), Stage Display (M8), and Confidence Display (M8.1) are real windows owned
    // by main. Without an Electron bridge (unit tests, dev harness) toggles stay local flags.
    if (hasWindowsBridge()) {
      const window_label =
        kind === 'stage' ? 'Stage' : kind === 'confidence' ? 'Confidence' : 'Output';
      void toggleWindowViaIpc(kind).then((res) => {
        if (!res.ok) {
          useToastsStore
            .getState()
            .reportError(res.error, `Failed to toggle the ${window_label} window`);
          return;
        }
        get().handleWindowsState(res.data);
      });
      return;
    }
    set((state) => ({
      outputsOpen: {
        ...state.outputsOpen,
        [kind]: !state.outputsOpen[kind]
      }
    }));
  },

  handleWindowsState: (window_state) => {
    set((state) => ({ outputsOpen: { ...state.outputsOpen, ...window_state } }));
  },

  loadDisplays: async () => {
    const res = await fetchDisplays();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to list displays');
      return;
    }
    set({ displays: res.data });
  },

  setOutputDisplay: async (display_id) => {
    const res = await setOutputDisplayViaIpc(display_id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to set the Output display');
      return;
    }
    useSettingsStore.setState({ machine: res.data });
  },

  setStageDisplay: async (display_id) => {
    const res = await setStageDisplayViaIpc(display_id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to set the Stage display');
      return;
    }
    useSettingsStore.setState({ machine: res.data });
  },

  setConfidenceDisplay: async (display_id) => {
    const res = await setConfidenceDisplayViaIpc(display_id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to set the Confidence display');
      return;
    }
    useSettingsStore.setState({ machine: res.data });
  },

  loadTemplates: async () => {
    const res = await fetchTemplates();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to load templates');
      return;
    }
    const templates = res.data.templates.length > 0 ? res.data.templates : [DEFAULT_TEMPLATE];
    const current_edit = get().editingTemplateId;
    const next_edit = templates.some((t) => t.id === current_edit)
      ? current_edit
      : templates[0].id;
    set({ templates, editingTemplateId: next_edit });

    if (res.data.corrupt.length > 0) {
      useToastsStore.getState().pushToast({
        tone: 'warning',
        title: `${res.data.corrupt.length} corrupt template file(s) skipped`,
        detail: res.data.corrupt.map((c) => c.fileName).join(', ')
      });
    }

    // Keep live OutputState template in sync if the currently active template was updated on disk.
    const live_template_id = useOutputStore.getState().outputState.template.id;
    const updated_live = templates.find((t) => t.id === live_template_id);
    if (updated_live) {
      useOutputStore.getState().setTemplate(updated_live);
    }
  },

  loadStageLayouts: async () => {
    const res = await fetchStageLayouts();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to load stage layouts');
      return;
    }
    const layouts = res.data.layouts.length > 0 ? res.data.layouts : [DEFAULT_STAGE_LAYOUT];
    const current_id = get().activeStageLayoutId;
    const active = layouts.find((item) => item.id === current_id) ?? layouts[0];
    set({ stageLayouts: layouts, activeStageLayoutId: active.id });
    useOutputStore.getState().setStageLayout(active);

    if (res.data.corrupt.length > 0) {
      useToastsStore.getState().pushToast({
        tone: 'warning',
        title: `${res.data.corrupt.length} corrupt stage layout file(s) skipped`,
        detail: res.data.corrupt.map((c) => c.fileName).join(', ')
      });
    }
  },

  selectStageLayout: (layout_id) => {
    const found = get().stageLayouts.find((item) => item.id === layout_id);
    if (!found) {
      return;
    }
    set({ activeStageLayoutId: found.id, statusMessage: `Stage layout: ${found.name}` });
    useOutputStore.getState().setStageLayout(found);
  },

  createStageLayout: async (name) => {
    const draft = createBlankStageLayout(name?.trim() || 'Custom Stage');
    const res = await saveStageLayoutViaIpc(draft);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to create stage layout');
      return null;
    }
    const created = res.data;
    set((state) => ({
      stageLayouts: [...state.stageLayouts.filter((l) => l.id !== created.id), created],
      activeStageLayoutId: created.id,
      statusMessage: `Created stage layout: ${created.name}`
    }));
    useOutputStore.getState().setStageLayout(created);
    return created;
  },

  saveStageLayout: async (layout) => {
    const res = await saveStageLayoutViaIpc(layout);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save stage layout');
      return null;
    }
    const saved = res.data;
    set((state) => ({
      stageLayouts: state.stageLayouts.some((l) => l.id === saved.id)
        ? state.stageLayouts.map((l) => (l.id === saved.id ? saved : l))
        : [...state.stageLayouts, saved],
      activeStageLayoutId: saved.id,
      statusMessage: `Saved stage layout: ${saved.name}`
    }));
    useOutputStore.getState().setStageLayout(saved);
    return saved;
  },

  duplicateStageLayout: async (layout_id) => {
    const res = await duplicateStageLayoutViaIpc(layout_id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to duplicate stage layout');
      return null;
    }
    const copy = res.data;
    set((state) => ({
      stageLayouts: [...state.stageLayouts.filter((l) => l.id !== copy.id), copy],
      activeStageLayoutId: copy.id,
      statusMessage: `Duplicated stage layout: ${copy.name}`
    }));
    useOutputStore.getState().setStageLayout(copy);
    return copy;
  },

  deleteStageLayout: async (layout_id) => {
    const res = await deleteStageLayoutViaIpc(layout_id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to delete stage layout');
      return false;
    }
    const remaining = get().stageLayouts.filter((l) => l.id !== layout_id);
    const safe_list = remaining.length > 0 ? remaining : [DEFAULT_STAGE_LAYOUT];
    const next_active =
      get().activeStageLayoutId === layout_id ? safe_list[0] : (safe_list.find((l) => l.id === get().activeStageLayoutId) ?? safe_list[0]);
    set({
      stageLayouts: safe_list,
      activeStageLayoutId: next_active.id,
      statusMessage: 'Deleted stage layout'
    });
    useOutputStore.getState().setStageLayout(next_active);
    return true;
  },

  selectTimer: (timer_id) => {
    set({ selectedTimerId: timer_id });
  },

  toggleTimerStartPause: (timer_id) => {
    const now = Date.now();
    const target_id =
      timer_id ??
      get().timers.find(
        (t) => t.id === get().selectedTimerId && (t.kind === 'countdown' || t.kind === 'countdownTo')
      )?.id ??
      get().timers.find((t) => t.kind === 'countdown' || t.kind === 'countdownTo')?.id ??
      get().selectedTimerId;
    const next_timers = get().timers.map((timer) =>
      timer.id === target_id ? toggleTimerStartPause(timer, now) : timer
    );
    const updated = next_timers.find((t) => t.id === target_id);
    set({
      timers: next_timers,
      statusMessage: updated
        ? `${updated.label ?? 'Timer'}: ${updated.status === 'running' ? 'Running' : 'Paused'}`
        : get().statusMessage
    });
    useOutputStore.getState().setTimers(next_timers);
  },

  resetTimerById: (timer_id) => {
    const target_id =
      timer_id ??
      get().timers.find(
        (t) => t.id === get().selectedTimerId && (t.kind === 'countdown' || t.kind === 'countdownTo')
      )?.id ??
      get().timers.find((t) => t.kind === 'countdown' || t.kind === 'countdownTo')?.id ??
      get().selectedTimerId;
    const next_timers = get().timers.map((timer) =>
      timer.id === target_id ? resetTimer(timer) : timer
    );
    set({ timers: next_timers, statusMessage: 'Timer reset' });
    useOutputStore.getState().setTimers(next_timers);
  },

  nudgeTimerById: (timer_id, delta_ms) => {
    const now = Date.now();
    const next_timers = get().timers.map((timer) =>
      timer.id === timer_id ? nudgeTimer(timer, delta_ms, now) : timer
    );
    set({ timers: next_timers });
    useOutputStore.getState().setTimers(next_timers);
  },

  setTimerDuration: (timer_id, duration_ms) => {
    const now = Date.now();
    const next_timers = get().timers.map((timer) =>
      timer.id === timer_id ? setTimerDurationMs(timer, duration_ms, now) : timer
    );
    set({ timers: next_timers });
    useOutputStore.getState().setTimers(next_timers);
  },

  setTimerTarget: (timer_id, time_text) => {
    const now = Date.now();
    const next_timers = get().timers.map((timer) =>
      timer.id === timer_id ? setTimerTargetTime(timer, time_text, now) : timer
    );
    set({ timers: next_timers });
    useOutputStore.getState().setTimers(next_timers);
  },

  updateTimerConfig: (timer_id, patch) => {
    const now = Date.now();
    const next_timers = get().timers.map((timer) => {
      if (timer.id !== timer_id) {
        return timer;
      }
      const next: TimerState = { ...timer, ...patch };
      if (patch.kind && patch.kind !== timer.kind) {
        if (patch.kind === 'countdown') {
          next.durationMs = next.durationMs ?? 5 * 60 * 1000;
          next.pausedRemainingMs = next.durationMs;
          next.status = 'idle';
          next.startedAtEpochMs = undefined;
        } else if (patch.kind === 'countdownTo') {
          const target_text = next.targetTimeText ?? '10:00';
          return { ...setTimerTargetTime(next, target_text, now), status: 'idle' as const };
        } else if (patch.kind === 'elapsed') {
          next.pausedRemainingMs = 0;
          next.status = 'idle';
          next.startedAtEpochMs = undefined;
        } else if (patch.kind === 'clock') {
          next.status = 'running';
        }
      }
      if (patch.position) {
        next.position = patch.position as TimerOverlayPosition;
      }
      return next;
    });
    set({ timers: next_timers });
    useOutputStore.getState().setTimers(next_timers);
  },

  renameTimer: (timer_id, name) => {
    const settings = useSettingsStore.getState();
    const timer_names = withTimerName(settings.library.timerNames ?? {}, timer_id, name);
    const next_timers = applyTimerNames(get().timers, createDefaultTimers(), timer_names);
    set({ timers: next_timers });
    useOutputStore.getState().setTimers(next_timers);
    void settings.updateLibrarySettings({ timerNames: timer_names }).then((res) => {
      if (!res.ok) {
        useToastsStore.getState().reportError(res.error, 'Failed to save the timer name');
      }
    });
  },

  hideTimerById: (timer_id) => {
    const next_timers = get().timers.map((timer) =>
      timer.id === timer_id ? { ...timer, showOnOutput: false, showOnStage: false } : timer
    );
    set({ timers: next_timers, statusMessage: 'Timer hidden' });
    useOutputStore.getState().setTimers(next_timers);
  },

  setEditingTemplateId: (template_id) => {
    set({ editingTemplateId: template_id });
  },

  setEditModeTarget: (target) => {
    if (target === 'slide') {
      const state = get();
      const flat_slides =
        state.activeDeck?.kind === 'presentation' ? buildFlatDeckSlides(state.activeDeck) : [];
      const has_existing =
        state.editingSlideId !== null &&
        flat_slides.some((item) => item.slide.id === state.editingSlideId);
      const selected_id =
        state.selectedSlideIndex !== null
          ? (flat_slides[state.selectedSlideIndex]?.slide.id ?? null)
          : null;
      set({
        editModeTarget: 'slide',
        editingSlideId: has_existing
          ? state.editingSlideId
          : (selected_id ?? flat_slides[0]?.slide.id ?? null)
      });
      return;
    }
    set({ editModeTarget: target });
  },

  setEditingSlideId: (slide_id) => {
    set({ editingSlideId: slide_id });
  },

  openTemplateInEditMode: (template_id) => {
    set({ editingTemplateId: template_id, editModeTarget: 'template', mode: 'edit' });
  },

  openSlideEditor: async (options) => {
    if (
      options?.presentationSlug &&
      options.presentationSlug !== get().activePresentationSlug
    ) {
      await get().selectPresentation(options.presentationSlug);
    }
    const state = get();
    const flat_slides =
      state.activeDeck?.kind === 'presentation' ? buildFlatDeckSlides(state.activeDeck) : [];
    const requested_id = options?.slideId;
    const resolved_slide_id =
      requested_id && flat_slides.some((item) => item.slide.id === requested_id)
        ? requested_id
        : state.selectedSlideIndex !== null && flat_slides[state.selectedSlideIndex]
          ? flat_slides[state.selectedSlideIndex].slide.id
          : (flat_slides[0]?.slide.id ?? null);
    set({
      editModeTarget: 'slide',
      editingSlideId: resolved_slide_id,
      mode: 'edit'
    });
  },

  savePresentationSlideOverride: async (slug, slide_id, patch) => {
    const current =
      get().activePresentation?.slug === slug
        ? get().activePresentation
        : await fetchPresentation(slug).then((res) => (res.ok ? res.data : null));
    if (!current) {
      useToastsStore.getState().reportError(
        { code: 'NOT_FOUND', message: `Presentation "${slug}" not found.` },
        'Failed to save slide override'
      );
      return null;
    }
    const updated = applySlideOverrideToPresentation(current, slide_id, patch);
    // Live-edit safety: persists presentation.json and refreshes activeDeck without mutating OutputState until re-select.
    return get().savePresentation({
      slug: updated.slug,
      title: updated.title,
      tags: updated.tags,
      collections: updated.collections,
      defaultTemplate: updated.defaultTemplate,
      sections: updated.sections
    });
  },

  savePresentationSections: async (slug, sections) => {
    const current =
      get().activePresentation?.slug === slug
        ? get().activePresentation
        : await fetchPresentation(slug).then((res) => (res.ok ? res.data : null));
    if (!current) {
      useToastsStore.getState().reportError(
        { code: 'NOT_FOUND', message: `Presentation "${slug}" not found.` },
        'Failed to update presentation slides'
      );
      return null;
    }
    return get().savePresentation({
      slug: current.slug,
      title: current.title,
      tags: current.tags,
      collections: current.collections,
      defaultTemplate: current.defaultTemplate,
      sections
    });
  },

  createTemplate: async (name) => {
    const draft = createBlankTemplate(name?.trim() || 'New Template');
    const res = await saveTemplateViaIpc(draft);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to create template');
      return null;
    }
    const created = res.data;
    set((state) => ({
      templates: [...state.templates.filter((t) => t.id !== created.id), created],
      editingTemplateId: created.id,
      editModeTarget: 'template',
      mode: 'edit',
      statusMessage: `Created template: ${created.name}`
    }));
    return created;
  },

  saveTemplate: async (template) => {
    const res = await saveTemplateViaIpc(template);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save template');
      return null;
    }
    const saved = res.data;
    set((state) => ({
      templates: state.templates.some((t) => t.id === saved.id)
        ? state.templates.map((t) => (t.id === saved.id ? saved : t))
        : [...state.templates, saved],
      editingTemplateId: saved.id,
      statusMessage: `Saved template: ${saved.name}`
    }));

    // Live-edit safety: saving the currently live template pushes it immediately so Preview == Output.
    if (useOutputStore.getState().outputState.template.id === saved.id) {
      useOutputStore.getState().setTemplate(saved);
    }
    return saved;
  },

  duplicateTemplate: async (template_id) => {
    const res = await duplicateTemplateViaIpc(template_id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to duplicate template');
      return null;
    }
    const copy = res.data;
    set((state) => ({
      templates: [...state.templates.filter((t) => t.id !== copy.id), copy],
      editingTemplateId: copy.id,
      statusMessage: `Duplicated template: ${copy.name}`
    }));
    return copy;
  },

  deleteTemplate: async (template_id) => {
    const res = await deleteTemplateViaIpc(template_id);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to delete template');
      return false;
    }
    set((state) => {
      const remaining = state.templates.filter((t) => t.id !== template_id);
      const safe_list = remaining.length > 0 ? remaining : [DEFAULT_TEMPLATE];
      const next_edit =
        state.editingTemplateId === template_id ? safe_list[0].id : state.editingTemplateId;
      return {
        templates: safe_list,
        editingTemplateId: next_edit,
        activeTemplateOverrideId:
          state.activeTemplateOverrideId === template_id ? null : state.activeTemplateOverrideId,
        statusMessage: 'Deleted template'
      };
    });
    return true;
  },

  applyTemplateToLive: (template_id) => {
    const found = get().templates.find((t) => t.id === template_id);
    if (!found) {
      return;
    }
    set({
      activeTemplateOverrideId: found.id,
      statusMessage: `Applied template: ${found.name}`
    });
    useOutputStore.getState().setTemplate(found);
  },

  setDefaultTemplate: async (content_type, template_id) => {
    const current_defaults = useSettingsStore.getState().library.defaultTemplates;
    const next_defaults = { ...current_defaults, [content_type]: template_id };
    const res = await useSettingsStore
      .getState()
      .updateLibrarySettings({ defaultTemplates: next_defaults });
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save default template');
      return;
    }
    set({ statusMessage: `Set default ${content_type} template` });
  },

  setSafeAreaPct: async (safe_area_pct) => {
    const clamped = Math.min(15, Math.max(0, Number.isFinite(safe_area_pct) ? safe_area_pct : 0));
    const res = await useSettingsStore
      .getState()
      .updateMachineSettings({ safeAreaPct: clamped });
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to save title-safe area');
      return;
    }
    useOutputStore.getState().setSafeAreaPct(clamped);
  },

  setLastShortcut: (shortcut) => {
    set({ lastShortcut: shortcut });
  },

  openQuickEditModal: async (slug) => {
    const active_song = get().activeSong;
    if (active_song && active_song.slug === slug) {
      set({ quickEditSongTarget: active_song });
      return;
    }
    const res = await fetchSong(slug);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to open Quick Edit');
      return;
    }
    set({ quickEditSongTarget: res.data });
  },

  closeQuickEditModal: () => {
    set({ quickEditSongTarget: null });
  },

  saveQuickEditLyrics: async (slug, lyrics_raw) => {
    const existing =
      (get().activeSong?.slug === slug ? get().activeSong : null) ??
      (get().quickEditSongTarget?.slug === slug ? get().quickEditSongTarget : null);
    const current_song =
      existing ??
      (await fetchSong(slug).then((res) => (res.ok ? res.data : null)));
    if (!current_song) {
      useToastsStore.getState().reportError(
        { code: 'NOT_FOUND', message: `Song "${slug}" not found.` },
        'Failed to save lyrics'
      );
      return false;
    }

    const applySavedSong = async (
      target_lyrics: string,
      base_song: Song
    ): Promise<Song | null> => {
      const parsed = parseLyricsText(target_lyrics, {
        maxLinesPerSlide: base_song.maxLinesPerSlide,
        sectionTypes: base_song.sectionTypes,
        titleFallback: base_song.title
      });
      const res = await persistSong({
        slug: base_song.slug,
        meta: {
          title: parsed.title || base_song.title,
          ...(parsed.author ?? base_song.author
            ? { author: parsed.author ?? base_song.author }
            : {}),
          ...(parsed.ccli ?? base_song.ccli ? { ccli: parsed.ccli ?? base_song.ccli } : {}),
          ...(parsed.key ?? base_song.key ? { key: parsed.key ?? base_song.key } : {}),
          ...(parsed.copyright ?? base_song.copyright
            ? { copyright: parsed.copyright ?? base_song.copyright }
            : {}),
          ...(base_song.transpose !== undefined ? { transpose: base_song.transpose } : {}),
          ...(base_song.capo !== undefined ? { capo: base_song.capo } : {}),
          tags: [...base_song.tags],
          collections: [...base_song.collections],
          ...(base_song.defaultTemplate ? { defaultTemplate: base_song.defaultTemplate } : {}),
          ...(base_song.arrangement ? { arrangement: [...base_song.arrangement] } : {}),
          ...(base_song.lastBackground !== undefined
            ? { lastBackground: base_song.lastBackground }
            : {}),
          ...(base_song.slideBackgrounds
            ? { slideBackgrounds: { ...base_song.slideBackgrounds } }
            : {}),
          ...(base_song.lastPresentedAt ? { lastPresentedAt: base_song.lastPresentedAt } : {}),
          ...(base_song.maxLinesPerSlide !== undefined
            ? { maxLinesPerSlide: base_song.maxLinesPerSlide }
            : {}),
          ...(base_song.sectionTypes ? { sectionTypes: { ...base_song.sectionTypes } } : {})
        },
        lyricsRaw: target_lyrics
      });
      if (!res.ok) {
        useToastsStore.getState().reportError(res.error, 'Failed to save lyrics');
        return null;
      }
      const saved = res.data;
      const slide_count = saved.sections.reduce((acc, sec) => acc + sec.slides.length, 0);
      const empty_mode = useSettingsStore.getState().library.defaultSongEmptySlide;
      set((state) => ({
        songs: state.songs.map((item) =>
          item.slug === saved.slug
            ? {
                ...item,
                title: saved.title,
                author: saved.author,
                key: saved.key,
                ccli: saved.ccli,
                slideCount: slide_count
              }
            : item
        ),
        activeSong: state.activeSongSlug === saved.slug ? saved : state.activeSong,
        activeDeck:
          state.activeSongSlug === saved.slug
            ? songToDeckItem(saved, { emptySlide: empty_mode })
            : state.activeDeck,
        quickEditSongTarget: null,
        statusMessage: `Saved lyrics: ${saved.title}`
      }));
      return saved;
    };

    const prev_lyrics = current_song.lyricsRaw;
    const saved = await applySavedSong(lyrics_raw, current_song);
    if (!saved) {
      return false;
    }

    if (prev_lyrics !== lyrics_raw) {
      useHistoryStore.getState().push({
        id: `quick-edit-${slug}-${Date.now()}`,
        label: `Quick Edit ${saved.title}`,
        scope: 'song',
        undo: async () => {
          await applySavedSong(prev_lyrics, saved);
        },
        redo: async () => {
          await applySavedSong(lyrics_raw, current_song);
        }
      });
    }
    return true;
  },

  setSongArrangement: async (slug, arrangement) => {
    const prev_arrangement =
      get().activeSong?.slug === slug ? (get().activeSong?.arrangement ?? null) : null;

    const applyArrangement = async (next_arr: string[] | null): Promise<Song | null> => {
      const res = await setSongArrangementViaIpc(slug, next_arr);
      if (!res.ok) {
        useToastsStore.getState().reportError(res.error, 'Failed to save song arrangement');
        return null;
      }
      const saved = res.data;
      const empty_mode = useSettingsStore.getState().library.defaultSongEmptySlide;
      set((state) => ({
        activeSong: state.activeSongSlug === slug ? saved : state.activeSong,
        activeDeck:
          state.activeSongSlug === slug
            ? songToDeckItem(saved, { emptySlide: empty_mode })
            : state.activeDeck,
        statusMessage:
          saved.arrangement && saved.arrangement.length > 0
            ? `Updated arrangement (${saved.arrangement.length} sections)`
            : 'Reset song arrangement to default order'
      }));
      return saved;
    };

    const saved = await applyArrangement(arrangement);
    if (!saved) {
      return false;
    }
    const prev_copy = prev_arrangement ? [...prev_arrangement] : null;
    const next_copy = arrangement ? [...arrangement] : null;
    useHistoryStore.getState().push({
      id: `arrangement-${slug}-${Date.now()}`,
      label: 'Change Arrangement',
      scope: 'song',
      undo: async () => {
        await applyArrangement(prev_copy);
      },
      redo: async () => {
        await applyArrangement(next_copy);
      }
    });
    return true;
  },

  setSongSlideBackground: async (slug, slide_key, background) => {
    const res = await setSongSlideBackgroundViaIpc(slug, slide_key, background);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to update slide background');
      return false;
    }
    const saved = res.data;
    const empty_mode = useSettingsStore.getState().library.defaultSongEmptySlide;
    set((state) => ({
      activeSong: state.activeSongSlug === slug ? saved : state.activeSong,
      activeDeck:
        state.activeSongSlug === slug
          ? songToDeckItem(saved, { emptySlide: empty_mode })
          : state.activeDeck,
      statusMessage: background
        ? `Assigned background to ${slide_key}`
        : `Cleared background on ${slide_key}`
    }));
    return true;
  },

  openSettingsModal: (tab = 'general') => {
    set({ settingsModalOpen: true, settingsActiveTab: tab });
    void get().loadDisplays();
    void get().loadLibraryLockStatus();
  },

  closeSettingsModal: () => {
    set({ settingsModalOpen: false, clickerDetectActive: false });
  },

  setSettingsActiveTab: (tab) => {
    set({ settingsActiveTab: tab });
  },

  requestDangerConfirm: (request) => {
    const confirm_enabled = useSettingsStore.getState().library.confirmOnDelete;
    if (!request.alwaysPrompt && !confirm_enabled) {
      void request.onConfirm();
      return;
    }
    set({ pendingConfirm: request });
  },

  requestAppClosePrompt: () => {
    const { outputsOpen, remoteStatus } = get();
    const active_surfaces: string[] = [];
    if (outputsOpen.output) {
      active_surfaces.push('Audience Output');
    }
    if (outputsOpen.stage) {
      active_surfaces.push('Stage Display');
    }
    if (outputsOpen.confidence) {
      active_surfaces.push('Confidence Display');
    }
    if (remoteStatus?.running) {
      active_surfaces.push('Wireless Remote');
    }
    const description =
      active_surfaces.length > 0
        ? `${active_surfaces.join(', ')} ${active_surfaces.length === 1 ? 'is' : 'are'} currently active. Closing will end the live session.`
        : 'Are you sure you want to close Presenting App?';

    get().requestDangerConfirm({
      title: 'Close Presenting App?',
      description,
      detail: 'Confirming saves your service plan, creates an automatic backup, and exits cleanly.',
      confirmLabel: 'Close App',
      cancelLabel: 'Stay Open',
      alwaysPrompt: true,
      onConfirm: async () => {
        await get().flushPendingAutosave();
        await confirmWindowCloseViaIpc();
      }
    });
  },

  cancelDangerConfirm: () => {
    set({ pendingConfirm: null });
  },

  acceptDangerConfirm: async () => {
    const current = get().pendingConfirm;
    if (!current) {
      return;
    }
    set({ pendingConfirm: null });
    await current.onConfirm();
  },

  applySettingsUpdate: async (machine_patch, library_patch) => {
    const settings_store = useSettingsStore.getState();
    const has_machine = Object.keys(machine_patch).length > 0;
    const has_library = Object.keys(library_patch).length > 0;

    if (has_machine) {
      const m_res = await settings_store.updateMachineSettings(machine_patch);
      if (!m_res.ok) {
        useToastsStore.getState().reportError(m_res.error, 'Failed to save computer settings');
        return false;
      }
      if (machine_patch.safeAreaPct !== undefined) {
        useOutputStore.getState().setSafeAreaPct(m_res.data.safeAreaPct);
      }
      if (machine_patch.outputMonitor !== undefined) {
        await get().setOutputDisplay(machine_patch.outputMonitor);
      }
      if (machine_patch.stageMonitor !== undefined) {
        await get().setStageDisplay(machine_patch.stageMonitor);
      }
      if (machine_patch.confidenceMonitor !== undefined) {
        await get().setConfidenceDisplay(machine_patch.confidenceMonitor);
      }
      if (machine_patch.remote !== undefined || machine_patch.pinLength !== undefined) {
        await get().loadRemoteStatus();
      }
    }

    if (has_library) {
      const l_res = await settings_store.updateLibrarySettings(library_patch);
      if (!l_res.ok) {
        useToastsStore.getState().reportError(l_res.error, 'Failed to save library settings');
        return false;
      }
      const next_lib = useSettingsStore.getState().library;
      const output_store = useOutputStore.getState();
      if (library_patch.backgroundPriority !== undefined) {
        output_store.setBackgroundPriority(next_lib.backgroundPriority);
      }
      if (library_patch.emptyBackground !== undefined || library_patch.logoMedia !== undefined) {
        output_store.setEmptyBackground(
          resolveEmptyBackground(next_lib.emptyBackground, next_lib.logoMedia)
        );
        output_store.setLogoMedia(resolveLogoMedia(next_lib.logoMedia));
      }
      if (
        library_patch.initialOutput !== undefined &&
        output_store.outputState.idleOutput !== null
      ) {
        output_store.setIdleOutput(next_lib.initialOutput);
      }
      if (library_patch.defaultSongEmptySlide !== undefined) {
        const active_song = get().activeSong;
        if (active_song) {
          set({
            activeDeck: songToDeckItem(active_song, {
              emptySlide: next_lib.defaultSongEmptySlide
            })
          });
        }
      }
      if (library_patch.mediaFolder !== undefined) {
        await get().loadMedia();
      }
      if (library_patch.crossItemNext !== undefined) {
        const active_slide_idx = get().activeSlideIndex;
        if (active_slide_idx !== null) {
          const slides = buildFlatDeckSlides(get().activeDeck);
          const active_playlist = get().activePlaylist;
          const next_service_item = active_playlist
            ? findNextPresentableServiceItem(active_playlist.items, get().activeServiceItemId)
            : null;
          const { nextPreview: next_preview, nextItemTitle: next_item_title } =
            buildCrossItemNextPreview({
              flatSlides: slides,
              currentIndex: active_slide_idx,
              crossItemNext: next_lib.crossItemNext,
              nextServiceItem: next_service_item
            });
          output_store.setOutput({
            nextPreview: next_preview,
            nextItemTitle: next_item_title
          });
        }
      }
    }

    set({ statusMessage: 'Settings saved' });
    return true;
  },

  loadLibraryLockStatus: async () => {
    const res = await fetchLibraryLockStatus();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to check library lock');
      return;
    }
    set({ libraryLock: res.data });
  },

  handleLibraryLockChanged: (status) => {
    set({ libraryLock: status });
  },

  overrideLibraryLock: async () => {
    const res = await overrideLibraryLockViaIpc();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to override library lock');
      return false;
    }
    set({ libraryLock: res.data, statusMessage: 'Library lock overridden — editing enabled' });
    return true;
  },

  relocateLibraryFolder: async (library_folder) => {
    const res = await relocateLibraryFolderViaIpc(library_folder);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to relocate library folder');
      return false;
    }
    useSettingsStore.setState({
      machine: res.data.machine,
      library: res.data.library
    });
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.theme = res.data.library.theme;
    }
    set({
      libraryLock: res.data.lockStatus,
      activeSong: null,
      activeSongSlug: null,
      activeDeck: cloneDefaultDemoDeck(),
      activeSlideIndex: null,
      selectedSlideIndex: null,
      statusMessage: `Library folder set to ${res.data.libraryDir}`
    });

    await Promise.all([
      get().loadShortcuts(),
      get().loadSectionTypes(),
      get().loadSongs(),
      get().loadMedia(),
      get().loadPlaylists(),
      get().loadTemplates()
    ]);
    return true;
  },

  loadFontCatalog: async () => {
    const res = await fetchFontCatalog();
    if (!res.ok) {
      return;
    }
    set({ fontCatalog: res.data });
  },

  flashClickerIgnored: () => {
    set((state) => ({
      clickerIgnoredVisible: true,
      clickerIgnoredCount: state.clickerIgnoredCount + 1
    }));
    if (clicker_flash_timer !== null) {
      clearTimeout(clicker_flash_timer);
    }
    clicker_flash_timer = setTimeout(() => {
      clicker_flash_timer = null;
      useControlStore.setState({ clickerIgnoredVisible: false });
    }, 1800);
  },

  setClickerDetectActive: (active) => {
    set({ clickerDetectActive: active });
  },

  backupModalMode: null,
  backups: [],
  recoverySnapshot: null,
  hasCheckedRecovery: false,

  openBackupModal: (mode) => {
    void get().flushPendingAutosave();
    set({ backupModalMode: mode });
    void get().loadBackups();
  },

  closeBackupModal: () => {
    set({ backupModalMode: null });
  },

  loadBackups: async () => {
    const res = await fetchBackups();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to list backups');
      return;
    }
    set({ backups: res.data });
  },

  createBackup: async (options) => {
    await get().flushPendingAutosave();
    const res = await createBackupViaIpc(options);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to create backup');
      return null;
    }
    await get().loadBackups();
    set({ statusMessage: `Backup created: ${res.data.fileName}` });
    useToastsStore.getState().pushToast({
      tone: 'success',
      title: 'Backup created',
      detail: `${res.data.fileName} (${res.data.entryCount} files)`
    });
    return res.data;
  },

  restoreBackup: async (zip_path) => {
    await get().flushPendingAutosave();
    const res = await restoreBackupViaIpc(zip_path);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to restore backup');
      return false;
    }
    useHistoryStore.getState().clear();
    set({
      backupModalMode: null,
      activeSong: null,
      activeSongSlug: null,
      activePresentation: null,
      activePresentationSlug: null,
      activePlaylist: null,
      activeServiceItemId: null,
      activeDeck: cloneDefaultDemoDeck(),
      activeSlideIndex: null,
      selectedSlideIndex: null
    });

    await useSettingsStore.getState().loadSettings();
    const reloaded_timers = applyTimerNames(
      get().timers,
      createDefaultTimers(),
      useSettingsStore.getState().library.timerNames ?? {}
    );
    set({ timers: reloaded_timers });
    useOutputStore.getState().setTimers(reloaded_timers);
    await Promise.all([
      get().loadShortcuts(),
      get().loadSectionTypes(),
      get().loadSongs(),
      get().loadPresentations(),
      get().loadMedia(),
      get().loadPlaylists(),
      get().loadTemplates(),
      get().loadStageLayouts()
    ]);

    set({ statusMessage: `Restored backup (${res.data.restoredFiles} files)` });
    useToastsStore.getState().pushToast({
      tone: 'success',
      title: 'Library backup restored',
      detail: `Restored ${res.data.restoredFiles} file(s). Computer settings preserved.`
    });
    return true;
  },

  flushPendingAutosave: async () => {
    if (playlist_autosave_timer !== null) {
      clearTimeout(playlist_autosave_timer);
      playlist_autosave_timer = null;
    }
    const to_save = pending_playlist_save;
    pending_playlist_save = null;
    if (to_save) {
      await persistPlaylistNow(to_save);
    }
  },

  saveRecoverySnapshotNow: async () => {
    const state = get();
    if (!state.hasCheckedRecovery || state.recoverySnapshot !== null) {
      return;
    }
    const output_state = useOutputStore.getState().outputState;
    const deck_kind = state.activeDeck?.kind ?? null;
    const deck_slug =
      deck_kind === 'song'
        ? state.activeSongSlug
        : deck_kind === 'presentation'
          ? state.activePresentationSlug
          : null;
    const snapshot = buildRecoverySnapshot({
      activePlaylistId: state.activePlaylist?.id ?? null,
      activeServiceItemId: state.activeServiceItemId,
      activeDeckKind: deck_kind,
      activeDeckSlug: deck_slug,
      activeSlideIndex: state.activeSlideIndex,
      outputState: output_state
    });
    await saveRecoverySessionViaIpc(snapshot);
  },

  resumeRecoveredSession: async () => {
    const snapshot = get().recoverySnapshot;
    if (!snapshot) {
      return;
    }
    if (snapshot.activeDeckKind === 'song' && snapshot.activeDeckSlug) {
      await get().selectSong(snapshot.activeDeckSlug);
    } else if (snapshot.activeDeckKind === 'presentation' && snapshot.activeDeckSlug) {
      await get().selectPresentation(snapshot.activeDeckSlug);
    }

    useOutputStore.getState().setOutput({
      showState: snapshot.outputState.showState,
      clearHeld: snapshot.outputState.clearHeld,
      idleOutput: snapshot.outputState.idleOutput,
      background: snapshot.outputState.background,
      backgroundSource: snapshot.outputState.backgroundSource,
      content: snapshot.outputState.content,
      nextPreview: snapshot.outputState.nextPreview,
      nextItemTitle: snapshot.outputState.nextItemTitle,
      template: snapshot.outputState.template,
      cleared: snapshot.outputState.cleared
    });
    set({
      recoverySnapshot: null,
      activeServiceItemId: snapshot.activeServiceItemId,
      activeSlideIndex: snapshot.activeSlideIndex,
      selectedSlideIndex: snapshot.activeSlideIndex,
      statusMessage: 'Recovered previous live session'
    });
    await clearRecoverySessionViaIpc();
  },

  dismissRecoverySession: async () => {
    set({ recoverySnapshot: null, statusMessage: 'Crash recovery dismissed' });
    await clearRecoverySessionViaIpc();
  },

  loadRemoteStatus: async () => {
    const res = await fetchRemoteStatus();
    if (!res.ok) {
      return;
    }
    set({ remoteStatus: res.data });
  },

  setRemoteEnabled: async (enabled) => {
    const res = await setRemoteEnabledViaIpc(enabled);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to toggle Wireless Remote');
      return;
    }
    set({ remoteStatus: res.data });
    useSettingsStore.setState((state) => ({
      machine: {
        ...state.machine,
        remote: { ...state.machine.remote, enabled: res.data.enabled }
      }
    }));
    if (res.data.error) {
      useToastsStore.getState().pushToast({
        tone: 'error',
        title: 'Wireless Remote failed to start',
        detail: res.data.error
      });
    } else {
      set({
        statusMessage: res.data.running
          ? `Wireless Remote listening on ${res.data.url ?? `port ${res.data.port}`}`
          : 'Wireless Remote stopped'
      });
    }
  },

  regenerateRemotePin: async () => {
    const res = await regenerateRemotePinViaIpc();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to regenerate remote PIN');
      return;
    }
    set({ remoteStatus: res.data, statusMessage: 'Wireless Remote PIN regenerated' });
  },

  revokeRemoteSessions: async () => {
    const res = await revokeRemoteSessionsViaIpc();
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to revoke remote sessions');
      return;
    }
    set({ remoteStatus: res.data, statusMessage: 'Revoked all remote sessions' });
    useToastsStore.getState().pushToast({
      tone: 'info',
      title: 'Revoked all remote sessions'
    });
  },

  selectRemoteInterface: async (address) => {
    const res = await selectRemoteInterfaceViaIpc(address);
    if (!res.ok) {
      useToastsStore.getState().reportError(res.error, 'Failed to select network interface');
      return;
    }
    set({ remoteStatus: res.data });
  },

  setRemotePopoverOpen: (open) => {
    set({ remotePopoverOpen: open });
  },

  handleRemoteStatus: (status) => {
    set({ remoteStatus: status });
  },

  handleRemoteCommand: async (command) => {
    const output_store = useOutputStore.getState();
    const rejectRemoteAdd = (detail: string): void => {
      useToastsStore.getState().pushToast({ tone: 'error', title: 'Remote add rejected', detail });
      set({ statusMessage: `Remote add rejected: ${detail}` });
    };
    const remoteInsertIndex = (): number => {
      const playlist = get().activePlaylist;
      return playlist ? resolveRemoteInsertIndex(playlist.items, get().activeServiceItemId) : 0;
    };
    switch (command.type) {
      case 'triggerServiceItem':
        if (get().activePlaylist?.items.some((item) => item.id === command.itemId)) {
          await get().selectServiceItem(command.itemId, { presentFirst: true });
        }
        break;
      case 'addSong': {
        const findSong = (): SongSummary | undefined =>
          get().songs.find((song) => song.slug === command.slug && !song.corrupt);
        // The phone searches disk; refresh once when Control's list is stale.
        let song = findSong();
        if (!song && !get().songs.some((entry) => entry.slug === command.slug)) {
          await get().loadSongs();
          song = findSong();
        }
        if (!song) {
          rejectRemoteAdd(`Unknown song "${command.slug}"`);
          break;
        }
        await get().addSongToService(song, remoteInsertIndex());
        break;
      }
      case 'addPassage': {
        const res = await lookupBibleReferenceViaIpc(command.translationId, command.reference);
        if (!res.ok || res.data.verses.length === 0) {
          rejectRemoteAdd(res.ok ? `No verses for "${command.reference}"` : res.error.message);
          break;
        }
        await get().queueBibleToService(
          res.data.verses,
          res.data.translationAbbreviation,
          res.data.translationId,
          remoteInsertIndex()
        );
        break;
      }
      case 'timerStartPause':
        if (get().timers.some((timer) => timer.id === command.timerId)) {
          get().toggleTimerStartPause(command.timerId);
        }
        break;
      case 'timerReset':
        if (get().timers.some((timer) => timer.id === command.timerId)) {
          get().resetTimerById(command.timerId);
        }
        break;
      case 'setSongArrangement': {
        if (get().libraryLock.readOnly) {
          break;
        }
        const active_song = get().activeSong;
        if (!active_song || active_song.slug !== command.slug) {
          break;
        }
        if (command.arrangement === null) {
          await get().setSongArrangement(active_song.slug, null);
          break;
        }
        const canonical_by_lower = new Map(
          active_song.sections.map((sec) => [sec.label.trim().toLowerCase(), sec.label])
        );
        const normalized: string[] = [];
        let all_valid = true;
        for (const label of command.arrangement) {
          const canonical = canonical_by_lower.get(label.trim().toLowerCase());
          if (!canonical) {
            all_valid = false;
            break;
          }
          normalized.push(canonical);
        }
        if (all_valid && normalized.length > 0) {
          await get().setSongArrangement(active_song.slug, normalized);
        }
        break;
      }
      case 'nextSlide':
        get().stepSlide('next');
        break;
      case 'prevSlide':
        get().stepSlide('prev');
        break;
      case 'nextGroup':
        get().stepSlide('next-group');
        break;
      case 'jumpToSection':
        get().presentSlideAt(command.index);
        break;
      case 'setShowState':
        if (command.showState === 'program') {
          output_store.setOutput({ showState: 'program', clearHeld: false });
        } else if (command.showState === 'black') {
          output_store.toggleScreenOverride('black');
        } else if (command.showState === 'logo') {
          output_store.toggleScreenOverride('logo');
        } else {
          output_store.toggleClearHold();
        }
        break;
      case 'clearLayer':
        output_store.clearLayer(command.layer);
        break;
      case 'clearAll':
        get().dispatchShortcutAction('clearAll');
        break;
    }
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
    if (playlist_autosave_timer !== null) {
      clearTimeout(playlist_autosave_timer);
      playlist_autosave_timer = null;
    }
    pending_playlist_save = null;
    last_playlist_save_at_ms = 0;
    set({
      mode: 'show',
      viewMode: 'grid',
      inspectorTab: 'groups',
      librarySearch: '',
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
      presentations: [],
      activePresentationSlug: null,
      activePresentation: null,
      newPresentationModalOpen: false,
      quickSlideOpen: false,
      activeBiblePassage: null,
      mediaItems: [],
      mediaCollections: ['Backgrounds', 'Foregrounds', 'Stills'],
      mediaActiveCollection: 'All Media',
      mediaFolder: '',
      previewMediaId: null,
      transcodeJobs: {},
      playlists: [],
      activePlaylist: null,
      activeServiceItemId: null,
      playlistSaveStatus: 'Ready',
      newSongModalOpen: false,
      newSongDraft: null,
      songPropertiesTarget: null,
      quickEditSongTarget: null,
      shortcuts: createDefaultShortcutsConfig('leftRight'),
      shortcutsModalOpen: false,
      settingsModalOpen: false,
      settingsActiveTab: 'general',
      pendingConfirm: null,
      libraryLock: { ...DEFAULT_LOCK_STATUS },
      fontCatalog: { bundled: [...DEFAULT_FONT_CATALOG.bundled], system: [] },
      clickerIgnoredVisible: false,
      clickerIgnoredCount: 0,
      clickerDetectActive: false,
      librarySmartFilter: { kind: 'all' },
      libraryCollection: null,
      lastMarkedSongSlug: null,
      liveSlide: null,
      displays: [],
      templates: [DEFAULT_TEMPLATE],
      editingTemplateId: DEFAULT_TEMPLATE.id,
      editModeTarget: 'template',
      editingSlideId: null,
      activeTemplateOverrideId: null,
      stageLayouts: [DEFAULT_STAGE_LAYOUT],
      activeStageLayoutId: DEFAULT_STAGE_LAYOUT.id,
      timers: createDefaultTimers(),
      selectedTimerId: 'timer-countdown',
      backupModalMode: null,
      backups: [],
      recoverySnapshot: null,
      hasCheckedRecovery: false,
      remoteStatus: null,
      remotePopoverOpen: false
    });
  }
}));

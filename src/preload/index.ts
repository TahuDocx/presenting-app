/**
 * preload/index -- Strict contextBridge exposure of typed PresenterBridge onto window.presenter.
 * Layer: preload  Rank: 0  (imports electron and shared/* only)
 * Invariant: Raw ipcRenderer is never exposed to renderer contexts.
 */
import { contextBridge, ipcRenderer, webUtils } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc';
import type { PresenterBridge } from '../shared/ipc';
import type {
  BackgroundSpec,
  CreateBackupOptions,
  CreatePresentationInput,
  CreateSongInput,
  ImportSongInput,
  LibraryChange,
  LibraryLockStatus,
  LibrarySettings,
  MachineSettings,
  MediaTranscodeProgress,
  OutputState,
  RecoverySessionSnapshot,
  RemoteCommand,
  RemoteServiceSnapshot,
  RemoteServerStatus,
  SavePresentationInput,
  SaveSongInput,
  SearchItemKind,
  SectionTypeDef,
  ServiceItem,
  ServicePlaylist,
  ShortcutArrowPreset,
  ShortcutsConfig,
  StageLayout,
  Template,
  UpdateSongPropertiesInput,
  WindowsOpenState
} from '../shared/types';

const bridge: PresenterBridge = {
  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_INFO),
  logError: (message: string, detail?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.APP_LOG_ERROR, message, detail),
  forceTestError: () => ipcRenderer.invoke(IPC_CHANNELS.APP_FORCE_ERROR_TEST),
  minimizeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MINIMIZE),
  maximizeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MAXIMIZE),
  closeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CLOSE),
  confirmWindowClose: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CONFIRM_CLOSE),
  onWindowCloseRequested: (listener: () => void) => {
    const wrapped = (): void => {
      listener();
    };
    ipcRenderer.on(IPC_CHANNELS.WINDOW_CLOSE_REQUESTED, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.WINDOW_CLOSE_REQUESTED, wrapped);
    };
  },
  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
  saveMachineSettings: (patch: Partial<MachineSettings>) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE_MACHINE, patch),
  saveLibrarySettings: (patch: Partial<LibrarySettings>) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE_LIBRARY, patch),
  getSectionTypes: () => ipcRenderer.invoke(IPC_CHANNELS.SECTION_TYPES_GET),
  saveSectionTypes: (types: SectionTypeDef[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.SECTION_TYPES_SAVE, types),
  getShortcuts: () => ipcRenderer.invoke(IPC_CHANNELS.SHORTCUTS_GET),
  saveShortcuts: (config: ShortcutsConfig) =>
    ipcRenderer.invoke(IPC_CHANNELS.SHORTCUTS_SAVE, config),
  resetShortcuts: (preset?: ShortcutArrowPreset) =>
    ipcRenderer.invoke(IPC_CHANNELS.SHORTCUTS_RESET, preset),
  listSongs: () => ipcRenderer.invoke(IPC_CHANNELS.SONGS_LIST),
  readSong: (slug: string) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_READ, slug),
  saveSong: (input: SaveSongInput) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_SAVE, input),
  importSong: (input: ImportSongInput) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_IMPORT, input),
  createSong: (input: CreateSongInput) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_CREATE, input),
  updateSongProperties: (input: UpdateSongPropertiesInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.SONGS_UPDATE_PROPERTIES, input),
  markSongPresented: (slug: string) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_MARK_PRESENTED, slug),
  setSongCollections: (slug: string, collections: string[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.SONGS_SET_COLLECTIONS, slug, collections),
  duplicateSong: (slug: string) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_DUPLICATE, slug),
  deleteSong: (slug: string) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_DELETE, slug),
  setSongSectionType: (slug: string, section_label: string, type_id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SONGS_SET_SECTION_TYPE, slug, section_label, type_id),
  setSongArrangement: (slug: string, arrangement: string[] | null) =>
    ipcRenderer.invoke(IPC_CHANNELS.SONGS_SET_ARRANGEMENT, slug, arrangement),
  setSongSlideBackground: (
    slug: string,
    slide_key: string,
    background: BackgroundSpec | null
  ) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_SET_SLIDE_BACKGROUND, slug, slide_key, background),
  revealSong: (slug: string) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_REVEAL, slug),
  searchLibrary: (query: string, kind?: SearchItemKind) =>
    ipcRenderer.invoke(IPC_CHANNELS.SEARCH_QUERY, query, kind),
  rebuildSearchIndex: () => ipcRenderer.invoke(IPC_CHANNELS.SEARCH_REBUILD),
  listPresentations: () => ipcRenderer.invoke(IPC_CHANNELS.PRESENTATIONS_LIST),
  readPresentation: (slug: string) => ipcRenderer.invoke(IPC_CHANNELS.PRESENTATIONS_READ, slug),
  createPresentation: (input: CreatePresentationInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.PRESENTATIONS_CREATE, input),
  savePresentation: (input: SavePresentationInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.PRESENTATIONS_SAVE, input),
  duplicatePresentation: (slug: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PRESENTATIONS_DUPLICATE, slug),
  deletePresentation: (slug: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PRESENTATIONS_DELETE, slug),
  setPresentationCollections: (slug: string, collections: string[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.PRESENTATIONS_SET_COLLECTIONS, slug, collections),
  convertSongToPresentation: (song_slug: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PRESENTATIONS_CONVERT_SONG, song_slug),
  revealPresentation: (slug: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PRESENTATIONS_REVEAL, slug),
  listFonts: () => ipcRenderer.invoke(IPC_CHANNELS.FONTS_LIST),
  getLibraryLockStatus: () => ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_GET_LOCK_STATUS),
  overrideLibraryLock: () => ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_OVERRIDE_LOCK),
  pickFolder: (title?: string, default_path?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_PICK_FOLDER, title, default_path),
  relocateLibraryFolder: (library_folder: string | null) =>
    ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_RELOCATE, library_folder),
  onLibraryLockChanged: (listener: (status: LibraryLockStatus) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, status: LibraryLockStatus): void => {
      listener(status);
    };
    ipcRenderer.on(IPC_CHANNELS.LIBRARY_LOCK_CHANGED, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.LIBRARY_LOCK_CHANGED, wrapped);
    };
  },
  listBibleTranslations: () => ipcRenderer.invoke(IPC_CHANNELS.BIBLE_LIST_TRANSLATIONS),
  getBibleBooks: (translation_id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_GET_BOOKS, translation_id),
  getBibleChapter: (translation_id: string, book_id: number, chapter: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_GET_CHAPTER, translation_id, book_id, chapter),
  lookupBibleReference: (translation_id: string, reference_query: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_LOOKUP_REFERENCE, translation_id, reference_query),
  listMedia: () => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_LIST),
  importMediaFiles: (file_paths: string[], collection?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.MEDIA_IMPORT_FILES, file_paths, collection),
  pickMediaFiles: () => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_PICK_FILES),
  copyMediaToFolder: (media_id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.MEDIA_COPY_TO_FOLDER, media_id),
  transcodeMedia: (media_id: string, keep_original?: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.MEDIA_TRANSCODE, media_id, keep_original),
  cancelMediaTranscode: (media_id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.MEDIA_CANCEL_TRANSCODE, media_id),
  createMediaCollection: (name: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.MEDIA_CREATE_COLLECTION, name),
  setMediaCollections: (media_id: string, collections: string[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.MEDIA_SET_COLLECTIONS, media_id, collections),
  setMediaLoop: (media_id: string, loop: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.MEDIA_SET_LOOP, media_id, loop),
  revealMedia: (media_id: string) => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_REVEAL, media_id),
  removeMedia: (media_id: string) => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_REMOVE, media_id),
  onMediaTranscodeProgress: (listener: (progress: MediaTranscodeProgress) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, progress: MediaTranscodeProgress): void => {
      listener(progress);
    };
    ipcRenderer.on(IPC_CHANNELS.MEDIA_TRANSCODE_PROGRESS, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.MEDIA_TRANSCODE_PROGRESS, wrapped);
    };
  },
  onLibraryChanged: (listener: (change: LibraryChange) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, change: LibraryChange): void => {
      listener(change);
    };
    ipcRenderer.on(IPC_CHANNELS.LIBRARY_CHANGED, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.LIBRARY_CHANGED, wrapped);
    };
  },
  toggleWindow: (kind: keyof WindowsOpenState) =>
    ipcRenderer.invoke(IPC_CHANNELS.WINDOWS_TOGGLE, kind),
  listDisplays: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOWS_LIST_DISPLAYS),
  setOutputDisplay: (display_id: string | null) =>
    ipcRenderer.invoke(IPC_CHANNELS.WINDOWS_SET_OUTPUT_DISPLAY, display_id),
  setStageDisplay: (display_id: string | null) =>
    ipcRenderer.invoke(IPC_CHANNELS.WINDOWS_SET_STAGE_DISPLAY, display_id),
  setConfidenceDisplay: (display_id: string | null) =>
    ipcRenderer.invoke(IPC_CHANNELS.WINDOWS_SET_CONFIDENCE_DISPLAY, display_id),
  onWindowsState: (listener: (state: Partial<WindowsOpenState>) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, state: Partial<WindowsOpenState>): void => {
      listener(state);
    };
    ipcRenderer.on(IPC_CHANNELS.WINDOWS_STATE, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.WINDOWS_STATE, wrapped);
    };
  },
  getConfidenceLayout: () => ipcRenderer.invoke(IPC_CHANNELS.CONFIDENCE_LAYOUTS_GET_DEFAULT),
  listStageLayouts: () => ipcRenderer.invoke(IPC_CHANNELS.STAGE_LAYOUTS_LIST),
  saveStageLayout: (layout: StageLayout) =>
    ipcRenderer.invoke(IPC_CHANNELS.STAGE_LAYOUTS_SAVE, layout),
  duplicateStageLayout: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.STAGE_LAYOUTS_DUPLICATE, id),
  deleteStageLayout: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.STAGE_LAYOUTS_DELETE, id),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  listPlaylists: () => ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_LIST),
  readPlaylist: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_READ, id),
  createPlaylist: (name: string, items?: ServiceItem[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_CREATE, name, items),
  savePlaylist: (playlist: ServicePlaylist) =>
    ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_SAVE, playlist),
  deletePlaylist: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_DELETE, id),
  listTemplates: () => ipcRenderer.invoke(IPC_CHANNELS.TEMPLATES_LIST),
  readTemplate: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.TEMPLATES_READ, id),
  saveTemplate: (template: Template) => ipcRenderer.invoke(IPC_CHANNELS.TEMPLATES_SAVE, template),
  duplicateTemplate: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.TEMPLATES_DUPLICATE, id),
  deleteTemplate: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.TEMPLATES_DELETE, id),
  listBackups: () => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_LIST),
  createBackup: (options?: CreateBackupOptions) =>
    ipcRenderer.invoke(IPC_CHANNELS.BACKUP_CREATE, options),
  pickBackupSavePath: () => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_PICK_SAVE_PATH),
  pickBackupRestoreFile: () => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_PICK_RESTORE_FILE),
  restoreBackup: (zip_path: string) => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_RESTORE, zip_path),
  getRecoverySession: () => ipcRenderer.invoke(IPC_CHANNELS.RECOVERY_GET),
  saveRecoverySession: (snapshot: RecoverySessionSnapshot) =>
    ipcRenderer.invoke(IPC_CHANNELS.RECOVERY_SAVE, snapshot),
  clearRecoverySession: () => ipcRenderer.invoke(IPC_CHANNELS.RECOVERY_CLEAR),
  getRemoteStatus: () => ipcRenderer.invoke(IPC_CHANNELS.REMOTE_GET_STATUS),
  setRemoteEnabled: (enabled: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.REMOTE_SET_ENABLED, enabled),
  regenerateRemotePin: () => ipcRenderer.invoke(IPC_CHANNELS.REMOTE_REGENERATE_PIN),
  revokeRemoteSessions: () => ipcRenderer.invoke(IPC_CHANNELS.REMOTE_REVOKE_ALL),
  selectRemoteInterface: (address: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.REMOTE_SELECT_INTERFACE, address),
  onRemoteStatus: (listener: (status: RemoteServerStatus) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, status: RemoteServerStatus): void => {
      listener(status);
    };
    ipcRenderer.on(IPC_CHANNELS.REMOTE_STATUS, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.REMOTE_STATUS, wrapped);
    };
  },
  onRemoteCommand: (listener: (command: RemoteCommand) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, command: RemoteCommand): void => {
      listener(command);
    };
    ipcRenderer.on(IPC_CHANNELS.REMOTE_COMMAND, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.REMOTE_COMMAND, wrapped);
    };
  },
  publishRemoteService: (snapshot: RemoteServiceSnapshot) =>
    ipcRenderer.invoke(IPC_CHANNELS.REMOTE_PUBLISH_SERVICE, snapshot),
  broadcastOutput: (state: OutputState) => ipcRenderer.invoke(IPC_CHANNELS.OUTPUT_BROADCAST, state),
  getOutputState: () => ipcRenderer.invoke(IPC_CHANNELS.OUTPUT_GET),
  onOutputState: (listener: (state: OutputState) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, state: OutputState): void => {
      listener(state);
    };
    ipcRenderer.on(IPC_CHANNELS.OUTPUT_STATE, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.OUTPUT_STATE, wrapped);
    };
  }
};

contextBridge.exposeInMainWorld('presenter', bridge);

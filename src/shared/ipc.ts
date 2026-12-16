/**
 * shared/ipc -- Typed IPC channel constants and preload window.presenter bridge contract.
 * Layer: shared  Rank: 1  (imports shared/types only)
 * Invariant: Preload exposes only these strictly typed methods; raw ipcRenderer is never exposed.
 */
import type {
  AppInfo,
  BackgroundSpec,
  BackupArchiveInfo,
  BibleBook,
  BibleLookupResult,
  BibleTranslationInfo,
  BibleVerse,
  ConfidenceLayout,
  CreateBackupOptions,
  CreatePresentationInput,
  CreateSongInput,
  DisplayInfo,
  FontCatalog,
  ImportMediaResult,
  ImportSongInput,
  IpcResult,
  LibraryChange,
  LibraryLockStatus,
  LibrarySettings,
  MachineSettings,
  MediaLibrarySnapshot,
  MediaTranscodeProgress,
  OutputState,
  PlaylistListResult,
  Presentation,
  PresentationListResult,
  RebuildSearchIndexResult,
  RecoverySessionSnapshot,
  RelocateLibraryResult,
  RemoteCommand,
  RemoteServiceSnapshot,
  RemoteServerStatus,
  RestoreBackupResult,
  SavePresentationInput,
  SaveSongInput,
  SearchItemKind,
  SearchLibraryResponse,
  SectionTypeDef,
  ServiceItem,
  ShortcutArrowPreset,
  ShortcutsConfig,
  ServicePlaylist,
  Settings,
  Song,
  SongListResult,
  StageLayout,
  StageLayoutListResult,
  Template,
  TemplateListResult,
  UpdateSongPropertiesInput,
  WindowsOpenState
} from './types';

export const IPC_CHANNELS = {
  APP_INFO: 'app:info',
  APP_LOG_ERROR: 'app:logError',
  APP_FORCE_ERROR_TEST: 'app:forceErrorTest',
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_MAXIMIZE: 'window:maximize',
  WINDOW_CLOSE: 'window:close',
  WINDOW_CONFIRM_CLOSE: 'window:confirmClose',
  WINDOW_CLOSE_REQUESTED: 'window:close-requested',
  SETTINGS_GET: 'settings:get',
  SETTINGS_SAVE_MACHINE: 'settings:saveMachine',
  SETTINGS_SAVE_LIBRARY: 'settings:saveLibrary',
  SECTION_TYPES_GET: 'sectionTypes:get',
  SECTION_TYPES_SAVE: 'sectionTypes:save',
  SHORTCUTS_GET: 'shortcuts:get',
  SHORTCUTS_SAVE: 'shortcuts:save',
  SHORTCUTS_RESET: 'shortcuts:reset',
  SONGS_LIST: 'songs:list',
  SONGS_READ: 'songs:read',
  SONGS_SAVE: 'songs:save',
  SONGS_IMPORT: 'songs:import',
  SONGS_CREATE: 'songs:create',
  SONGS_UPDATE_PROPERTIES: 'songs:updateProperties',
  SONGS_MARK_PRESENTED: 'songs:markPresented',
  SONGS_SET_COLLECTIONS: 'songs:setCollections',
  SONGS_DUPLICATE: 'songs:duplicate',
  SONGS_DELETE: 'songs:delete',
  SONGS_SET_SECTION_TYPE: 'songs:setSectionType',
  SONGS_SET_ARRANGEMENT: 'songs:setArrangement',
  SONGS_SET_SLIDE_BACKGROUND: 'songs:setSlideBackground',
  SONGS_REVEAL: 'songs:reveal',
  SEARCH_QUERY: 'search:query',
  SEARCH_REBUILD: 'search:rebuild',
  PRESENTATIONS_LIST: 'presentations:list',
  PRESENTATIONS_READ: 'presentations:read',
  PRESENTATIONS_CREATE: 'presentations:create',
  PRESENTATIONS_SAVE: 'presentations:save',
  PRESENTATIONS_DUPLICATE: 'presentations:duplicate',
  PRESENTATIONS_DELETE: 'presentations:delete',
  PRESENTATIONS_SET_COLLECTIONS: 'presentations:setCollections',
  PRESENTATIONS_CONVERT_SONG: 'presentations:convertSong',
  PRESENTATIONS_REVEAL: 'presentations:reveal',
  FONTS_LIST: 'fonts:list',
  LIBRARY_GET_LOCK_STATUS: 'library:getLockStatus',
  LIBRARY_OVERRIDE_LOCK: 'library:overrideLock',
  LIBRARY_PICK_FOLDER: 'library:pickFolder',
  LIBRARY_RELOCATE: 'library:relocate',
  LIBRARY_LOCK_CHANGED: 'library:lockChanged',
  BIBLE_LIST_TRANSLATIONS: 'bible:listTranslations',
  BIBLE_GET_BOOKS: 'bible:getBooks',
  BIBLE_GET_CHAPTER: 'bible:getChapter',
  BIBLE_LOOKUP_REFERENCE: 'bible:lookupReference',
  MEDIA_LIST: 'media:list',
  MEDIA_IMPORT_FILES: 'media:importFiles',
  MEDIA_PICK_FILES: 'media:pickFiles',
  MEDIA_COPY_TO_FOLDER: 'media:copyToFolder',
  MEDIA_TRANSCODE: 'media:transcode',
  MEDIA_CANCEL_TRANSCODE: 'media:cancelTranscode',
  MEDIA_CREATE_COLLECTION: 'media:createCollection',
  MEDIA_SET_COLLECTIONS: 'media:setCollections',
  MEDIA_SET_LOOP: 'media:setLoop',
  MEDIA_REVEAL: 'media:reveal',
  MEDIA_REMOVE: 'media:remove',
  MEDIA_TRANSCODE_PROGRESS: 'media:transcodeProgress',
  LIBRARY_CHANGED: 'library:changed',
  WINDOWS_TOGGLE: 'windows:toggle',
  WINDOWS_LIST_DISPLAYS: 'windows:listDisplays',
  WINDOWS_SET_OUTPUT_DISPLAY: 'windows:setOutputDisplay',
  WINDOWS_SET_STAGE_DISPLAY: 'windows:setStageDisplay',
  WINDOWS_SET_CONFIDENCE_DISPLAY: 'windows:setConfidenceDisplay',
  WINDOWS_STATE: 'windows:state',
  CONFIDENCE_LAYOUTS_GET_DEFAULT: 'confidenceLayouts:getDefault',
  STAGE_LAYOUTS_LIST: 'stageLayouts:list',
  STAGE_LAYOUTS_SAVE: 'stageLayouts:save',
  STAGE_LAYOUTS_DUPLICATE: 'stageLayouts:duplicate',
  STAGE_LAYOUTS_DELETE: 'stageLayouts:delete',
  PLAYLISTS_LIST: 'playlists:list',
  PLAYLISTS_READ: 'playlists:read',
  PLAYLISTS_CREATE: 'playlists:create',
  PLAYLISTS_SAVE: 'playlists:save',
  PLAYLISTS_DELETE: 'playlists:delete',
  TEMPLATES_LIST: 'templates:list',
  TEMPLATES_READ: 'templates:read',
  TEMPLATES_SAVE: 'templates:save',
  TEMPLATES_DUPLICATE: 'templates:duplicate',
  TEMPLATES_DELETE: 'templates:delete',
  BACKUP_LIST: 'backup:list',
  BACKUP_CREATE: 'backup:create',
  BACKUP_PICK_SAVE_PATH: 'backup:pickSavePath',
  BACKUP_PICK_RESTORE_FILE: 'backup:pickRestoreFile',
  BACKUP_RESTORE: 'backup:restore',
  RECOVERY_GET: 'recovery:get',
  RECOVERY_SAVE: 'recovery:save',
  RECOVERY_CLEAR: 'recovery:clear',
  REMOTE_GET_STATUS: 'remote:getStatus',
  REMOTE_SET_ENABLED: 'remote:setEnabled',
  REMOTE_REGENERATE_PIN: 'remote:regeneratePin',
  REMOTE_REVOKE_ALL: 'remote:revokeAll',
  REMOTE_SELECT_INTERFACE: 'remote:selectInterface',
  REMOTE_STATUS: 'remote:status',
  REMOTE_COMMAND: 'remote:command',
  REMOTE_PUBLISH_SERVICE: 'remote:publishService',
  OUTPUT_BROADCAST: 'output:broadcast',
  OUTPUT_GET: 'output:get',
  OUTPUT_STATE: 'output:state'
} as const;

export interface PresenterBridge {
  getAppInfo(): Promise<IpcResult<AppInfo>>;
  logError(message: string, detail?: string): Promise<IpcResult<void>>;
  forceTestError(): Promise<IpcResult<void>>;
  minimizeWindow(): Promise<IpcResult<void>>;
  maximizeWindow(): Promise<IpcResult<void>>;
  closeWindow(): Promise<IpcResult<void>>;
  confirmWindowClose(): Promise<IpcResult<void>>;
  onWindowCloseRequested(listener: () => void): () => void;
  getSettings(): Promise<IpcResult<Settings>>;
  saveMachineSettings(patch: Partial<MachineSettings>): Promise<IpcResult<MachineSettings>>;
  saveLibrarySettings(patch: Partial<LibrarySettings>): Promise<IpcResult<LibrarySettings>>;
  getSectionTypes(): Promise<IpcResult<SectionTypeDef[]>>;
  saveSectionTypes(types: SectionTypeDef[]): Promise<IpcResult<SectionTypeDef[]>>;
  getShortcuts(): Promise<IpcResult<ShortcutsConfig>>;
  saveShortcuts(config: ShortcutsConfig): Promise<IpcResult<ShortcutsConfig>>;
  resetShortcuts(preset?: ShortcutArrowPreset): Promise<IpcResult<ShortcutsConfig>>;
  listSongs(): Promise<IpcResult<SongListResult>>;
  readSong(slug: string): Promise<IpcResult<Song>>;
  saveSong(input: SaveSongInput): Promise<IpcResult<Song>>;
  importSong(input: ImportSongInput): Promise<IpcResult<Song>>;
  createSong(input: CreateSongInput): Promise<IpcResult<Song>>;
  updateSongProperties(input: UpdateSongPropertiesInput): Promise<IpcResult<Song>>;
  markSongPresented(slug: string): Promise<IpcResult<Song>>;
  setSongCollections(slug: string, collections: string[]): Promise<IpcResult<Song>>;
  duplicateSong(slug: string): Promise<IpcResult<Song>>;
  deleteSong(slug: string): Promise<IpcResult<void>>;
  setSongSectionType(
    slug: string,
    section_label: string,
    type_id: string
  ): Promise<IpcResult<Song>>;
  setSongArrangement(slug: string, arrangement: string[] | null): Promise<IpcResult<Song>>;
  setSongSlideBackground(
    slug: string,
    slide_key: string,
    background: BackgroundSpec | null
  ): Promise<IpcResult<Song>>;
  revealSong(slug: string): Promise<IpcResult<void>>;
  searchLibrary(query: string, kind?: SearchItemKind): Promise<IpcResult<SearchLibraryResponse>>;
  rebuildSearchIndex(): Promise<IpcResult<RebuildSearchIndexResult>>;
  listPresentations(): Promise<IpcResult<PresentationListResult>>;
  readPresentation(slug: string): Promise<IpcResult<Presentation>>;
  createPresentation(input: CreatePresentationInput): Promise<IpcResult<Presentation>>;
  savePresentation(input: SavePresentationInput): Promise<IpcResult<Presentation>>;
  duplicatePresentation(slug: string): Promise<IpcResult<Presentation>>;
  deletePresentation(slug: string): Promise<IpcResult<void>>;
  setPresentationCollections(slug: string, collections: string[]): Promise<IpcResult<Presentation>>;
  convertSongToPresentation(song_slug: string): Promise<IpcResult<Presentation>>;
  revealPresentation(slug: string): Promise<IpcResult<void>>;
  listFonts(): Promise<IpcResult<FontCatalog>>;
  getLibraryLockStatus(): Promise<IpcResult<LibraryLockStatus>>;
  overrideLibraryLock(): Promise<IpcResult<LibraryLockStatus>>;
  pickFolder(title?: string, default_path?: string): Promise<IpcResult<string | null>>;
  relocateLibraryFolder(library_folder: string | null): Promise<IpcResult<RelocateLibraryResult>>;
  onLibraryLockChanged(listener: (status: LibraryLockStatus) => void): () => void;
  listBibleTranslations(): Promise<IpcResult<BibleTranslationInfo[]>>;
  getBibleBooks(translation_id: string): Promise<IpcResult<BibleBook[]>>;
  getBibleChapter(
    translation_id: string,
    book_id: number,
    chapter: number
  ): Promise<IpcResult<BibleVerse[]>>;
  lookupBibleReference(
    translation_id: string,
    reference_query: string
  ): Promise<IpcResult<BibleLookupResult>>;
  listMedia(): Promise<IpcResult<MediaLibrarySnapshot>>;
  importMediaFiles(
    file_paths: string[],
    collection?: string
  ): Promise<IpcResult<ImportMediaResult>>;
  pickMediaFiles(): Promise<IpcResult<string[]>>;
  copyMediaToFolder(media_id: string): Promise<IpcResult<MediaLibrarySnapshot>>;
  transcodeMedia(
    media_id: string,
    keep_original?: boolean
  ): Promise<IpcResult<MediaLibrarySnapshot>>;
  cancelMediaTranscode(media_id: string): Promise<IpcResult<void>>;
  createMediaCollection(name: string): Promise<IpcResult<MediaLibrarySnapshot>>;
  setMediaCollections(
    media_id: string,
    collections: string[]
  ): Promise<IpcResult<MediaLibrarySnapshot>>;
  setMediaLoop(media_id: string, loop: boolean): Promise<IpcResult<MediaLibrarySnapshot>>;
  revealMedia(media_id: string): Promise<IpcResult<void>>;
  removeMedia(media_id: string): Promise<IpcResult<MediaLibrarySnapshot>>;
  onMediaTranscodeProgress(listener: (progress: MediaTranscodeProgress) => void): () => void;
  onLibraryChanged(listener: (change: LibraryChange) => void): () => void;
  toggleWindow(kind: keyof WindowsOpenState): Promise<IpcResult<Partial<WindowsOpenState>>>;
  listDisplays(): Promise<IpcResult<DisplayInfo[]>>;
  setOutputDisplay(display_id: string | null): Promise<IpcResult<MachineSettings>>;
  setStageDisplay(display_id: string | null): Promise<IpcResult<MachineSettings>>;
  setConfidenceDisplay(display_id: string | null): Promise<IpcResult<MachineSettings>>;
  onWindowsState(listener: (state: Partial<WindowsOpenState>) => void): () => void;
  getConfidenceLayout(): Promise<IpcResult<ConfidenceLayout>>;
  listStageLayouts(): Promise<IpcResult<StageLayoutListResult>>;
  saveStageLayout(layout: StageLayout): Promise<IpcResult<StageLayout>>;
  duplicateStageLayout(id: string): Promise<IpcResult<StageLayout>>;
  deleteStageLayout(id: string): Promise<IpcResult<void>>;
  getPathForFile(file: File): string;
  listPlaylists(): Promise<IpcResult<PlaylistListResult>>;
  readPlaylist(id: string): Promise<IpcResult<ServicePlaylist>>;
  createPlaylist(name: string, items?: ServiceItem[]): Promise<IpcResult<ServicePlaylist>>;
  savePlaylist(playlist: ServicePlaylist): Promise<IpcResult<ServicePlaylist>>;
  deletePlaylist(id: string): Promise<IpcResult<void>>;
  listTemplates(): Promise<IpcResult<TemplateListResult>>;
  readTemplate(id: string): Promise<IpcResult<Template>>;
  saveTemplate(template: Template): Promise<IpcResult<Template>>;
  duplicateTemplate(id: string): Promise<IpcResult<Template>>;
  deleteTemplate(id: string): Promise<IpcResult<void>>;
  listBackups(): Promise<IpcResult<BackupArchiveInfo[]>>;
  createBackup(options?: CreateBackupOptions): Promise<IpcResult<BackupArchiveInfo>>;
  pickBackupSavePath(): Promise<IpcResult<string | null>>;
  pickBackupRestoreFile(): Promise<IpcResult<string | null>>;
  restoreBackup(zip_path: string): Promise<IpcResult<RestoreBackupResult>>;
  getRecoverySession(): Promise<IpcResult<RecoverySessionSnapshot | null>>;
  saveRecoverySession(snapshot: RecoverySessionSnapshot): Promise<IpcResult<void>>;
  clearRecoverySession(): Promise<IpcResult<void>>;
  getRemoteStatus(): Promise<IpcResult<RemoteServerStatus>>;
  setRemoteEnabled(enabled: boolean): Promise<IpcResult<RemoteServerStatus>>;
  regenerateRemotePin(): Promise<IpcResult<RemoteServerStatus>>;
  revokeRemoteSessions(): Promise<IpcResult<RemoteServerStatus>>;
  selectRemoteInterface(address: string): Promise<IpcResult<RemoteServerStatus>>;
  onRemoteStatus(listener: (status: RemoteServerStatus) => void): () => void;
  onRemoteCommand(listener: (command: RemoteCommand) => void): () => void;
  publishRemoteService(snapshot: RemoteServiceSnapshot): Promise<IpcResult<void>>;
  broadcastOutput(state: OutputState): Promise<IpcResult<OutputState>>;
  getOutputState(): Promise<IpcResult<OutputState>>;
  onOutputState(listener: (state: OutputState) => void): () => void;
}

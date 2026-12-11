/**
 * preload/index -- Strict contextBridge exposure of typed PresenterBridge onto window.presenter.
 * Layer: preload  Rank: 0  (imports electron and shared/* only)
 * Invariant: Raw ipcRenderer is never exposed to renderer contexts.
 */
import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc';
import type { PresenterBridge } from '../shared/ipc';
import type {
  CreateSongInput,
  ImportSongInput,
  LibrarySettings,
  MachineSettings,
  OutputState,
  SaveSongInput,
  SectionTypeDef,
  UpdateSongPropertiesInput
} from '../shared/types';

const bridge: PresenterBridge = {
  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_INFO),
  logError: (message: string, detail?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.APP_LOG_ERROR, message, detail),
  forceTestError: () => ipcRenderer.invoke(IPC_CHANNELS.APP_FORCE_ERROR_TEST),
  minimizeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MINIMIZE),
  maximizeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MAXIMIZE),
  closeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CLOSE),
  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
  saveMachineSettings: (patch: Partial<MachineSettings>) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE_MACHINE, patch),
  saveLibrarySettings: (patch: Partial<LibrarySettings>) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE_LIBRARY, patch),
  getSectionTypes: () => ipcRenderer.invoke(IPC_CHANNELS.SECTION_TYPES_GET),
  saveSectionTypes: (types: SectionTypeDef[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.SECTION_TYPES_SAVE, types),
  listSongs: () => ipcRenderer.invoke(IPC_CHANNELS.SONGS_LIST),
  readSong: (slug: string) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_READ, slug),
  saveSong: (input: SaveSongInput) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_SAVE, input),
  importSong: (input: ImportSongInput) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_IMPORT, input),
  createSong: (input: CreateSongInput) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_CREATE, input),
  updateSongProperties: (input: UpdateSongPropertiesInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.SONGS_UPDATE_PROPERTIES, input),
  duplicateSong: (slug: string) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_DUPLICATE, slug),
  deleteSong: (slug: string) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_DELETE, slug),
  setSongSectionType: (slug: string, section_label: string, type_id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SONGS_SET_SECTION_TYPE, slug, section_label, type_id),
  revealSong: (slug: string) => ipcRenderer.invoke(IPC_CHANNELS.SONGS_REVEAL, slug),
  listBibleTranslations: () => ipcRenderer.invoke(IPC_CHANNELS.BIBLE_LIST_TRANSLATIONS),
  getBibleBooks: (translation_id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_GET_BOOKS, translation_id),
  getBibleChapter: (translation_id: string, book_id: number, chapter: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_GET_CHAPTER, translation_id, book_id, chapter),
  lookupBibleReference: (translation_id: string, reference_query: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_LOOKUP_REFERENCE, translation_id, reference_query),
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

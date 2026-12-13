/**
 * main/ipc/songs -- Electron IPC handlers for song CRUD, paste/drop import, section type updates, and Reveal in File Manager.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/{error,state}, services/storage)
 * Invariant: Handlers delegate all disk/validation work to services/storage and return typed IpcResult envelopes.
 */
import { ipcMain, shell } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type {
  AppError,
  BackgroundSpec,
  CreateSongInput,
  ImportSongInput,
  SaveSongInput,
  Song,
  SongListResult,
  UpdateSongPropertiesInput
} from '../../shared/types';
import { handleIpc } from '../infra/error';
import { assertLibraryWritable } from '../infra/state';
import type { AppState } from '../infra/state';
import {
  createNewSong,
  deleteSong,
  duplicateSong,
  importSong,
  listSongs,
  markSongPresented,
  readSong,
  resolveSongFilePath,
  saveSong,
  setSongCollections,
  setSongSlideBackground,
  updateSongArrangement,
  updateSongProperties,
  updateSongSectionType
} from '../services/storage';

/**
 * Register all `songs:*` Electron IPC handlers against `ipcMain`.
 * Side effect: reads/writes `songs/<slug>/` on disk and reveals folders in OS file manager on `songs:reveal`.
 */
export function registerSongsIpc(app_state: AppState, on_error?: (err: AppError) => void): void {
  ipcMain.handle(IPC_CHANNELS.SONGS_LIST, () =>
    handleIpc<SongListResult>(() => listSongs(app_state.paths), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SONGS_READ, (_event, slug: string) =>
    handleIpc<Song>(() => readSong(app_state.paths, slug), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SONGS_SAVE, (_event, input: SaveSongInput) =>
    handleIpc<Song>(() => {
      assertLibraryWritable(app_state);
      return saveSong(app_state.paths, input);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SONGS_IMPORT, (_event, input: ImportSongInput) =>
    handleIpc<Song>(() => {
      assertLibraryWritable(app_state);
      return importSong(app_state.paths, input, app_state.settings.library.maxLinesPerSlide);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SONGS_CREATE, (_event, input: CreateSongInput) =>
    handleIpc<Song>(() => {
      assertLibraryWritable(app_state);
      return createNewSong(app_state.paths, input, app_state.settings.library.maxLinesPerSlide);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SONGS_UPDATE_PROPERTIES, (_event, input: UpdateSongPropertiesInput) =>
    handleIpc<Song>(() => {
      assertLibraryWritable(app_state);
      return updateSongProperties(app_state.paths, input);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SONGS_MARK_PRESENTED, (_event, slug: string) =>
    handleIpc<Song>(() => {
      assertLibraryWritable(app_state);
      return markSongPresented(app_state.paths, slug);
    }, on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.SONGS_SET_COLLECTIONS,
    (_event, slug: string, collections: string[]) =>
      handleIpc<Song>(() => {
        assertLibraryWritable(app_state);
        return setSongCollections(
          app_state.paths,
          slug,
          Array.isArray(collections) ? collections : []
        );
      }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SONGS_DUPLICATE, (_event, slug: string) =>
    handleIpc<Song>(() => {
      assertLibraryWritable(app_state);
      return duplicateSong(app_state.paths, slug);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SONGS_DELETE, (_event, slug: string) =>
    handleIpc<void>(() => {
      assertLibraryWritable(app_state);
      return deleteSong(app_state.paths, slug);
    }, on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.SONGS_SET_SECTION_TYPE,
    (_event, slug: string, section_label: string, type_id: string) =>
      handleIpc<Song>(() => {
        assertLibraryWritable(app_state);
        return updateSongSectionType(app_state.paths, slug, section_label, type_id);
      }, on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.SONGS_SET_ARRANGEMENT,
    (_event, slug: string, arrangement: string[] | null) =>
      handleIpc<Song>(() => {
        assertLibraryWritable(app_state);
        return updateSongArrangement(app_state.paths, slug, arrangement);
      }, on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.SONGS_SET_SLIDE_BACKGROUND,
    (_event, slug: string, slide_key: string, background: BackgroundSpec | null) =>
      handleIpc<Song>(() => {
        assertLibraryWritable(app_state);
        return setSongSlideBackground(app_state.paths, slug, slide_key, background);
      }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SONGS_REVEAL, (_event, slug: string) =>
    handleIpc<void>(() => {
      const target_path = resolveSongFilePath(app_state.paths, slug);
      shell.showItemInFolder(target_path);
    }, on_error)
  );
}

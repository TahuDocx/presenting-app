/**
 * main/ipc/presentations -- Electron IPC handlers for Presentations CRUD, collections, Song conversion, and Reveal.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/error, infra/state, services/presentations)
 * Invariant: Every write handler checks assertLibraryWritable(app_state) before mutating disk.
 */
import { ipcMain, shell } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type {
  AppError,
  CreatePresentationInput,
  Presentation,
  PresentationListResult,
  SavePresentationInput
} from '../../shared/types';
import { handleIpc } from '../infra/error';
import { assertLibraryWritable } from '../infra/state';
import type { AppState } from '../infra/state';
import {
  convertSongToPresentation,
  createPresentation,
  deletePresentation,
  duplicatePresentation,
  listPresentations,
  readPresentation,
  resolvePresentationFilePath,
  savePresentation,
  setPresentationCollections
} from '../services/presentations';

/**
 * Register `presentations:*` IPC handlers bound to `app_state`.
 */
export function registerPresentationsIpc(
  app_state: AppState,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.PRESENTATIONS_LIST, () =>
    handleIpc<PresentationListResult>(() => listPresentations(app_state.paths), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.PRESENTATIONS_READ, (_event, slug: string) =>
    handleIpc<Presentation>(() => readPresentation(app_state.paths, slug), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.PRESENTATIONS_CREATE, (_event, input: CreatePresentationInput) =>
    handleIpc<Presentation>(() => {
      assertLibraryWritable(app_state);
      return createPresentation(app_state.paths, input);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.PRESENTATIONS_SAVE, (_event, input: SavePresentationInput) =>
    handleIpc<Presentation>(() => {
      assertLibraryWritable(app_state);
      return savePresentation(app_state.paths, input);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.PRESENTATIONS_DUPLICATE, (_event, slug: string) =>
    handleIpc<Presentation>(() => {
      assertLibraryWritable(app_state);
      return duplicatePresentation(app_state.paths, slug);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.PRESENTATIONS_DELETE, (_event, slug: string) =>
    handleIpc<void>(() => {
      assertLibraryWritable(app_state);
      return deletePresentation(app_state.paths, slug);
    }, on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.PRESENTATIONS_SET_COLLECTIONS,
    (_event, slug: string, collections: string[]) =>
      handleIpc<Presentation>(() => {
        assertLibraryWritable(app_state);
        return setPresentationCollections(app_state.paths, slug, collections);
      }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.PRESENTATIONS_CONVERT_SONG, (_event, song_slug: string) =>
    handleIpc<Presentation>(() => {
      assertLibraryWritable(app_state);
      return convertSongToPresentation(app_state.paths, song_slug);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.PRESENTATIONS_REVEAL, (_event, slug: string) =>
    handleIpc<void>(() => {
      const target_path = resolvePresentationFilePath(app_state.paths, slug);
      shell.showItemInFolder(target_path);
    }, on_error)
  );
}

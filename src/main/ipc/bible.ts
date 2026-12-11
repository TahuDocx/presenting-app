/**
 * main/ipc/bible -- Electron IPC handlers for Bible translations, book lists, chapter browsing, and reference lookup.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/{error,state}, services/bible)
 * Invariant: Handlers validate & execute read-only SQLite Bible operations via services/bible and return typed IpcResult envelopes.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type {
  AppError,
  BibleBook,
  BibleLookupResult,
  BibleTranslationInfo,
  BibleVerse
} from '../../shared/types';
import { handleIpc } from '../infra/error';
import type { AppState } from '../infra/state';
import {
  getBibleBooks,
  getBibleChapter,
  listBibleTranslations,
  lookupBibleReference
} from '../services/bible';

/**
 * Register all `bible:*` Electron IPC handlers against `ipcMain`.
 */
export function registerBibleIpc(
  app_state: AppState,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.BIBLE_LIST_TRANSLATIONS, () =>
    handleIpc<BibleTranslationInfo[]>(() => listBibleTranslations(app_state.paths), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.BIBLE_GET_BOOKS, (_event, translation_id: string) =>
    handleIpc<BibleBook[]>(() => getBibleBooks(app_state.paths, translation_id), on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.BIBLE_GET_CHAPTER,
    (_event, translation_id: string, book_id: number, chapter: number) =>
      handleIpc<BibleVerse[]>(
        () => getBibleChapter(app_state.paths, translation_id, book_id, chapter),
        on_error
      )
  );

  ipcMain.handle(
    IPC_CHANNELS.BIBLE_LOOKUP_REFERENCE,
    (_event, translation_id: string, reference_query: string) =>
      handleIpc<BibleLookupResult>(
        () => lookupBibleReference(app_state.paths, translation_id, reference_query),
        on_error
      )
  );
}

/**
 * main/ipc/search -- Electron IPC handlers for FTS5 library search and manual index rebuild (M15).
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/error, infra/state, services/search)
 * Invariant: Read queries never require write lock; rebuild checks assertLibraryWritable when writable or skips safely.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type {
  AppError,
  RebuildSearchIndexResult,
  SearchItemKind,
  SearchLibraryResponse
} from '../../shared/types';
import { handleIpc } from '../infra/error';
import type { AppState } from '../infra/state';
import { querySearchIndex, rebuildSearchIndex } from '../services/search';

/**
 * Register `search:query` and `search:rebuild` IPC handlers bound to `app_state`.
 */
export function registerSearchIpc(
  app_state: AppState,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(
    IPC_CHANNELS.SEARCH_QUERY,
    (_event, query: string, kind?: SearchItemKind) =>
      handleIpc<SearchLibraryResponse>(() => querySearchIndex(app_state.paths, query, kind), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SEARCH_REBUILD, () =>
    handleIpc<RebuildSearchIndexResult>(() => rebuildSearchIndex(app_state.paths), on_error)
  );
}

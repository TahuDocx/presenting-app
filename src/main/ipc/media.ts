/**
 * main/ipc/media -- Electron IPC handlers for Media Bin library, file picker, copy-in, reveal, and FFmpeg transcoding.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/{error,state}, services/media)
 * Invariant: Syncs app_state.registeredMediaPaths on every mutation so media:// serves referenced out-of-folder files safely.
 */
import { BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { AppError, ImportMediaResult, MediaLibrarySnapshot } from '../../shared/types';
import { handleIpc } from '../infra/error';
import { assertLibraryWritable, setRegisteredMediaPaths } from '../infra/state';
import type { AppState } from '../infra/state';
import {
  copyMediaIntoFolder,
  createMediaCollection,
  getMediaItemFilePath,
  importMediaFiles,
  listMedia,
  removeMediaItem,
  setMediaItemCollections,
  setMediaItemLoop,
  transcodeMediaItem
} from '../services/media';

function syncAllowListedPaths(app_state: AppState, snapshot: MediaLibrarySnapshot): MediaLibrarySnapshot {
  setRegisteredMediaPaths(
    app_state,
    snapshot.items.map((item) => item.filePath)
  );
  return snapshot;
}

/**
 * Register all `media:*` Electron IPC handlers against `ipcMain`.
 * Side effect: attaches handlers on `ipcMain` and opens native open-file dialog / OS file manager on demand.
 */
export function registerMediaIpc(
  app_state: AppState,
  on_error?: (err: AppError) => void
): void {
  const active_transcodes = new Map<string, AbortController>();

  ipcMain.handle(IPC_CHANNELS.MEDIA_LIST, () =>
    handleIpc<MediaLibrarySnapshot>(async () => {
      const snapshot = await listMedia(app_state.paths, app_state.settings.library.mediaFolder);
      return syncAllowListedPaths(app_state, snapshot);
    }, on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.MEDIA_IMPORT_FILES,
    (_event, file_paths: string[], collection?: string) =>
      handleIpc<ImportMediaResult>(async () => {
        assertLibraryWritable(app_state);
        const result = await importMediaFiles(
          app_state.paths,
          Array.isArray(file_paths) ? file_paths : [],
          app_state.settings.library.mediaFolder,
          collection
        );
        syncAllowListedPaths(app_state, result.snapshot);
        return result;
      }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.MEDIA_PICK_FILES, (event) =>
    handleIpc<string[]>(async () => {
      const owner = BrowserWindow.fromWebContents(event.sender) ?? undefined;
      const dialog_options: Electron.OpenDialogOptions = {
        title: 'Import Media Files',
        properties: ['openFile', 'multiSelections'],
        filters: [
          {
            name: 'Media Files',
            extensions: [
              'png',
              'jpg',
              'jpeg',
              'webp',
              'gif',
              'svg',
              'bmp',
              'mp4',
              'webm',
              'mov',
              'mkv',
              'avi',
              'wmv',
              'm4v',
              'mp3',
              'wav',
              'ogg',
              'aac',
              'm4a',
              'flac'
            ]
          },
          { name: 'All Files', extensions: ['*'] }
        ]
      };
      const result = owner
        ? await dialog.showOpenDialog(owner, dialog_options)
        : await dialog.showOpenDialog(dialog_options);
      return result.canceled ? [] : result.filePaths;
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.MEDIA_COPY_TO_FOLDER, (_event, media_id: string) =>
    handleIpc<MediaLibrarySnapshot>(async () => {
      assertLibraryWritable(app_state);
      const snapshot = await copyMediaIntoFolder(
        app_state.paths,
        media_id,
        app_state.settings.library.mediaFolder
      );
      return syncAllowListedPaths(app_state, snapshot);
    }, on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.MEDIA_TRANSCODE,
    (event, media_id: string, keep_original?: boolean) =>
      handleIpc<MediaLibrarySnapshot>(async () => {
        assertLibraryWritable(app_state);
        const controller = new AbortController();
        active_transcodes.set(media_id, controller);
        try {
          const snapshot = await transcodeMediaItem(
            app_state.paths,
            media_id,
            app_state.settings.library.mediaFolder,
            {
              keepOriginal: Boolean(keep_original),
              signal: controller.signal
            },
            (progress) => {
              if (!event.sender.isDestroyed()) {
                event.sender.send(IPC_CHANNELS.MEDIA_TRANSCODE_PROGRESS, progress);
              }
            }
          );
          return syncAllowListedPaths(app_state, snapshot);
        } finally {
          if (active_transcodes.get(media_id) === controller) {
            active_transcodes.delete(media_id);
          }
        }
      }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.MEDIA_CANCEL_TRANSCODE, (_event, media_id: string) =>
    handleIpc<void>(() => {
      const controller = active_transcodes.get(media_id);
      if (controller) {
        controller.abort();
        active_transcodes.delete(media_id);
      }
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.MEDIA_CREATE_COLLECTION, (_event, name: string) =>
    handleIpc<MediaLibrarySnapshot>(async () => {
      assertLibraryWritable(app_state);
      const snapshot = await createMediaCollection(
        app_state.paths,
        name,
        app_state.settings.library.mediaFolder
      );
      return syncAllowListedPaths(app_state, snapshot);
    }, on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.MEDIA_SET_COLLECTIONS,
    (_event, media_id: string, collections: string[]) =>
      handleIpc<MediaLibrarySnapshot>(async () => {
        assertLibraryWritable(app_state);
        const snapshot = await setMediaItemCollections(
          app_state.paths,
          media_id,
          Array.isArray(collections) ? collections : [],
          app_state.settings.library.mediaFolder
        );
        return syncAllowListedPaths(app_state, snapshot);
      }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.MEDIA_SET_LOOP, (_event, media_id: string, loop: boolean) =>
    handleIpc<MediaLibrarySnapshot>(async () => {
      assertLibraryWritable(app_state);
      const snapshot = await setMediaItemLoop(
        app_state.paths,
        media_id,
        Boolean(loop),
        app_state.settings.library.mediaFolder
      );
      return syncAllowListedPaths(app_state, snapshot);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.MEDIA_REVEAL, (_event, media_id: string) =>
    handleIpc<void>(async () => {
      const target_path = await getMediaItemFilePath(app_state.paths, media_id);
      shell.showItemInFolder(target_path);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.MEDIA_REMOVE, (_event, media_id: string) =>
    handleIpc<MediaLibrarySnapshot>(async () => {
      assertLibraryWritable(app_state);
      const snapshot = await removeMediaItem(
        app_state.paths,
        media_id,
        app_state.settings.library.mediaFolder
      );
      return syncAllowListedPaths(app_state, snapshot);
    }, on_error)
  );
}

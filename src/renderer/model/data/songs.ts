/**
 * renderer/model/data/songs -- Typed preload IPC wrappers for song listing, reading, paste/drop import, duplicate, delete, section-type updates, and OS reveal.
 * Layer: renderer/model/data  Rank: 2  (imports shared/ipc and shared/types only; NEVER imports model/stores)
 * Invariant: All bridge calls normalize missing bridges or unexpected rejections into structured IpcResult envelopes.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import type {
  AppError,
  BackgroundSpec,
  CreateSongInput,
  ImportSongInput,
  IpcResult,
  LibraryChange,
  RebuildSearchIndexResult,
  SaveSongInput,
  SearchItemKind,
  SearchLibraryResponse,
  Song,
  SongListResult,
  UpdateSongPropertiesInput
} from '../../../shared/types';

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

function toInternalError(err: unknown, fallback_message: string): AppError {
  return {
    code: 'INTERNAL',
    message: err instanceof Error && err.message ? err.message : fallback_message
  };
}

function unavailableResult<T>(message: string): IpcResult<T> {
  return {
    ok: false,
    error: { code: 'INTERNAL', message }
  };
}

/**
 * Parse comma-separated tag text and append trimmed, case-insensitively unique tags to `existing`.
 */
export function appendUniqueTags(existing: readonly string[], raw_input: string): string[] {
  const candidates = raw_input
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (candidates.length === 0) {
    return [...existing];
  }
  const next = [...existing];
  const seen = new Set(existing.map((tag) => tag.toLowerCase()));
  for (const candidate of candidates) {
    const key = candidate.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      next.push(candidate);
    }
  }
  return next;
}

/**
 * Fetch all song summaries (including corrupt flags) via preload IPC.
 */
export async function fetchSongs(): Promise<IpcResult<SongListResult>> {
  const bridge = getPresenterBridge();
  if (!bridge?.listSongs) {
    return { ok: true, data: { songs: [], corruptCount: 0 } };
  }
  try {
    return await bridge.listSongs();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to list songs') };
  }
}

/**
 * Load a single parsed song (`song.json` + `lyrics.txt`) by `slug`.
 */
export async function fetchSong(slug: string): Promise<IpcResult<Song>> {
  const bridge = getPresenterBridge();
  if (!bridge?.readSong) {
    return unavailableResult('Songs bridge is not available.');
  }
  try {
    return await bridge.readSong(slug);
  } catch (err) {
    return { ok: false, error: toInternalError(err, `Failed to read song "${slug}"`) };
  }
}

/**
 * Save updated metadata and `lyricsRaw` for an existing song slug.
 */
export async function persistSong(input: SaveSongInput): Promise<IpcResult<Song>> {
  const bridge = getPresenterBridge();
  if (!bridge?.saveSong) {
    return unavailableResult('Songs bridge is not available.');
  }
  try {
    return await bridge.saveSong(input);
  } catch (err) {
    return { ok: false, error: toInternalError(err, `Failed to save song "${input.slug}"`) };
  }
}

/**
 * Import pasted or `.txt`-dropped lyrics into a new canonical song folder.
 */
export async function importSongViaIpc(input: ImportSongInput): Promise<IpcResult<Song>> {
  const bridge = getPresenterBridge();
  if (!bridge?.importSong) {
    return unavailableResult('Songs bridge is not available.');
  }
  try {
    return await bridge.importSong(input);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to import song') };
  }
}

/**
 * Create a new canonical song (`songs/<slug>/lyrics.txt` + `song.json`) via preload IPC.
 */
export async function createSongViaIpc(input: CreateSongInput): Promise<IpcResult<Song>> {
  const bridge = getPresenterBridge();
  if (!bridge?.createSong) {
    return unavailableResult('Songs bridge is not available.');
  }
  try {
    return await bridge.createSong(input);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to create song') };
  }
}

/**
 * Update song properties (`title`, `author`, `ccli`, `key`, `copyright`, `tags`, `maxLinesPerSlide`)
 * while preserving the immutable folder `slug`.
 */
/**
 * Subscribe to main-process `library:changed` batches (external library-folder edits). Returns an unsubscribe.
 */
export function subscribeLibraryChanged(listener: (change: LibraryChange) => void): () => void {
  const bridge = getPresenterBridge();
  if (!bridge?.onLibraryChanged) {
    return () => {};
  }
  return bridge.onLibraryChanged(listener);
}

/**
 * Record that a song just went live (`lastPresentedAt`) via preload IPC.
 * Side effect: invokes `window.presenter.markSongPresented()` over Electron IPC.
 */
export async function markSongPresentedViaIpc(slug: string): Promise<IpcResult<Song>> {
  const bridge = getPresenterBridge();
  if (!bridge?.markSongPresented) {
    return unavailableResult('Songs bridge is not available.');
  }
  try {
    return await bridge.markSongPresented(slug);
  } catch (err) {
    return { ok: false, error: toInternalError(err, `Failed to mark "${slug}" as presented`) };
  }
}

/**
 * Replace a song's collections via preload IPC.
 * Side effect: invokes `window.presenter.setSongCollections()` over Electron IPC.
 */
export async function setSongCollectionsViaIpc(
  slug: string,
  collections: string[]
): Promise<IpcResult<Song>> {
  const bridge = getPresenterBridge();
  if (!bridge?.setSongCollections) {
    return unavailableResult('Songs bridge is not available.');
  }
  try {
    return await bridge.setSongCollections(slug, collections);
  } catch (err) {
    return { ok: false, error: toInternalError(err, `Failed to set collections for "${slug}"`) };
  }
}

export async function updateSongPropertiesViaIpc(
  input: UpdateSongPropertiesInput
): Promise<IpcResult<Song>> {
  const bridge = getPresenterBridge();
  if (!bridge?.updateSongProperties) {
    return unavailableResult('Songs bridge is not available.');
  }
  try {
    return await bridge.updateSongProperties(input);
  } catch (err) {
    return {
      ok: false,
      error: toInternalError(err, `Failed to update properties for "${input.slug}"`)
    };
  }
}

/**
 * Duplicate an existing song to a new collision-free slug.
 */
export async function duplicateSongViaIpc(slug: string): Promise<IpcResult<Song>> {
  const bridge = getPresenterBridge();
  if (!bridge?.duplicateSong) {
    return unavailableResult('Songs bridge is not available.');
  }
  try {
    return await bridge.duplicateSong(slug);
  } catch (err) {
    return { ok: false, error: toInternalError(err, `Failed to duplicate song "${slug}"`) };
  }
}

/**
 * Permanently remove a song directory by slug.
 */
export async function deleteSongViaIpc(slug: string): Promise<IpcResult<void>> {
  const bridge = getPresenterBridge();
  if (!bridge?.deleteSong) {
    return unavailableResult('Songs bridge is not available.');
  }
  try {
    return await bridge.deleteSong(slug);
  } catch (err) {
    return { ok: false, error: toInternalError(err, `Failed to delete song "${slug}"`) };
  }
}

/**
 * Persist a section label's explicit type override into `songs/<slug>/song.json`.
 */
export async function persistSongSectionType(
  slug: string,
  section_label: string,
  type_id: string
): Promise<IpcResult<Song>> {
  const bridge = getPresenterBridge();
  if (!bridge?.setSongSectionType) {
    return unavailableResult('Songs bridge is not available.');
  }
  try {
    return await bridge.setSongSectionType(slug, section_label, type_id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to update song section type') };
  }
}

/**
 * Persist a song's custom playback arrangement sequence (`null` resets to default lyrics order).
 */
export async function setSongArrangementViaIpc(
  slug: string,
  arrangement: string[] | null
): Promise<IpcResult<Song>> {
  const bridge = getPresenterBridge();
  if (!bridge?.setSongArrangement) {
    return unavailableResult('Songs arrangement bridge is not available.');
  }
  try {
    return await bridge.setSongArrangement(slug, arrangement);
  } catch (err) {
    return { ok: false, error: toInternalError(err, `Failed to update arrangement for "${slug}"`) };
  }
}

/**
 * Persist or clear a per-slide background (`"<section label>#<n>"` -> `BackgroundSpec`) for `slug`.
 */
export async function setSongSlideBackgroundViaIpc(
  slug: string,
  slide_key: string,
  background: BackgroundSpec | null
): Promise<IpcResult<Song>> {
  const bridge = getPresenterBridge();
  if (!bridge?.setSongSlideBackground) {
    return unavailableResult('Songs slide background bridge is not available.');
  }
  try {
    return await bridge.setSongSlideBackground(slug, slide_key, background);
  } catch (err) {
    return {
      ok: false,
      error: toInternalError(err, `Failed to update slide background for "${slug}"`)
    };
  }
}

/**
 * Ask Electron Main to reveal the song file in the OS file manager.
 */
export async function revealSongInFolder(slug: string): Promise<IpcResult<void>> {
  const bridge = getPresenterBridge();
  if (!bridge?.revealSong) {
    return unavailableResult('Songs bridge is not available.');
  }
  try {
    return await bridge.revealSong(slug);
  } catch (err) {
    return { ok: false, error: toInternalError(err, `Failed to reveal song "${slug}"`) };
  }
}

/**
 * Query the main-process SQLite FTS5 library index (`library.sqlite`) for songs or presentations.
 */
export async function searchLibraryIndex(
  query: string,
  kind?: SearchItemKind
): Promise<IpcResult<SearchLibraryResponse>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.searchLibrary !== 'function') {
    return unavailableResult('Search bridge is not available.');
  }
  try {
    return await bridge.searchLibrary(query, kind);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to query library search index') };
  }
}

/**
 * Trigger a full rebuild of `library.sqlite` FTS5 index from canonical files on disk.
 */
export async function rebuildLibrarySearchIndex(): Promise<IpcResult<RebuildSearchIndexResult>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.rebuildSearchIndex !== 'function') {
    return unavailableResult('Search rebuild bridge is not available.');
  }
  try {
    return await bridge.rebuildSearchIndex();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to rebuild search index') };
  }
}

/**
 * main/infra/watcher -- Debounced library-folder watcher reporting external edits as `LibraryChange` batches.
 * Layer: main/infra  Rank: 3  (imports json self-write map, shared/types, node:fs, node:path; never calls services)
 * Invariant: Ignores *.tmp staging files and the app's own atomic writes; one flush per quiet period.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { LibraryChange, LibraryChangeKind } from '../../shared/types';
import { isSelfWrite } from './json';

const DEFAULT_DEBOUNCE_MS = 300;
const TEMP_FILE_PATTERN = /\.tmp(\.|$)/;
const FOLDER_KINDS: Record<string, LibraryChangeKind> = {
  songs: 'songs',
  presentations: 'presentations',
  templates: 'templates',
  playlists: 'playlists',
  media: 'media',
  'media.json': 'media'
};

export interface ChangeAggregatorOptions {
  root: string;
  debounceMs: number;
  isSelfWrite: (abs_path: string) => boolean;
  onFlush: (change: LibraryChange) => void;
}

export interface ChangeAggregator {
  record: (relative_path: string) => void;
  dispose: () => void;
}

export interface WatchLibraryOptions {
  debounceMs?: number;
}

function isExistingDirectory(abs_path: string): boolean {
  try {
    return fs.statSync(abs_path).isDirectory();
  } catch {
    return false;
  }
}

function toPosixPath(relative_path: string): string {
  return relative_path
    .split(/[\\/]+/)
    .filter(Boolean)
    .join('/');
}

/**
 * Map a library-relative path (either separator) to the content kind owning its first path segment.
 */
export function classifyLibraryPath(relative_path: string): LibraryChangeKind {
  const first_segment = toPosixPath(relative_path).split('/')[0] ?? '';
  return FOLDER_KINDS[first_segment] ?? 'other';
}

/**
 * Collect raw watcher paths and emit one deduplicated, sorted `LibraryChange` after `debounceMs` of quiet.
 * Side effect: owns one timer; `dispose()` cancels it and drops pending paths.
 */
export function createChangeAggregator(options: ChangeAggregatorOptions): ChangeAggregator {
  const pending = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let is_disposed = false;

  const flush = (): void => {
    timer = null;
    if (pending.size === 0) {
      return;
    }
    const paths = [...pending].sort();
    pending.clear();
    const kinds = [...new Set(paths.map(classifyLibraryPath))].sort();
    options.onFlush({ kinds, paths });
  };

  return {
    record: (relative_path) => {
      if (is_disposed) {
        return;
      }
      const posix_path = toPosixPath(relative_path);
      if (!posix_path || TEMP_FILE_PATTERN.test(posix_path)) {
        return;
      }
      if (options.isSelfWrite(path.resolve(options.root, posix_path))) {
        return;
      }
      pending.add(posix_path);
      if (timer !== null) {
        clearTimeout(timer);
      }
      timer = setTimeout(flush, options.debounceMs);
    },
    dispose: () => {
      is_disposed = true;
      pending.clear();
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    }
  };
}

/**
 * Watch `root` recursively with Node's built-in `fs.watch` and report external edits in debounced batches.
 * Returns a stop function. Watcher errors (folder removed, permissions) stop watching silently.
 * Side effect: holds one native recursive watch handle until stopped.
 */
export function watchLibraryFolder(
  root: string,
  on_change: (change: LibraryChange) => void,
  options: WatchLibraryOptions = {}
): () => void {
  const aggregator = createChangeAggregator({
    root,
    debounceMs: options.debounceMs ?? DEFAULT_DEBOUNCE_MS,
    isSelfWrite,
    onFlush: on_change
  });

  let watcher: fs.FSWatcher | null = null;
  try {
    watcher = fs.watch(root, { recursive: true }, (_event_type, file_name) => {
      if (!file_name) {
        return;
      }
      const relative_path = file_name.toString();
      // Windows also reports every parent folder of a written file; those echo self-writes, so skip existing
      // directories (a deleted song folder no longer exists and still gets through).
      if (isExistingDirectory(path.join(root, relative_path))) {
        return;
      }
      aggregator.record(relative_path);
    });
    watcher.on('error', () => {
      watcher?.close();
    });
  } catch {
    // shortcut: a missing/unwatchable library folder disables live reload; restart picks it up again.
    watcher = null;
  }

  return () => {
    aggregator.dispose();
    watcher?.close();
  };
}

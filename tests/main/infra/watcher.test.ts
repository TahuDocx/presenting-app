/**
 * tests/main/infra/watcher -- Unit + real-filesystem tests for the library folder watcher.
 * Layer: tests/main  Rank: test  (verifies main/infra/watcher)
 * Invariant: One debounced flush per burst; *.tmp and self-writes never reach the listener.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearSelfWrites, markSelfWrite } from '../../../src/main/infra/json';
import {
  classifyLibraryPath,
  createChangeAggregator,
  watchLibraryFolder
} from '../../../src/main/infra/watcher';
import type { LibraryChange } from '../../../src/shared/types';

describe('main/infra/watcher classifyLibraryPath', () => {
  it('classifies_by_first_path_segment_with_either_separator', () => {
    expect(classifyLibraryPath('songs/amazing-grace/lyrics.txt')).toBe('songs');
    expect(classifyLibraryPath('songs\\amazing-grace\\song.json')).toBe('songs');
    expect(classifyLibraryPath('presentations/notices/presentation.json')).toBe('presentations');
    expect(classifyLibraryPath('templates/lower-third.json')).toBe('templates');
    expect(classifyLibraryPath('playlists/sunday.json')).toBe('playlists');
    expect(classifyLibraryPath('media/loop.mp4')).toBe('media');
    expect(classifyLibraryPath('media.json')).toBe('media');
    expect(classifyLibraryPath('settings.library.json')).toBe('other');
  });
});

describe('main/infra/watcher createChangeAggregator', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('flushes_once_per_quiet_period_with_deduplicated_paths_and_kinds', () => {
    vi.useFakeTimers();
    const flushes: LibraryChange[] = [];
    const aggregator = createChangeAggregator({
      root: '/lib',
      debounceMs: 200,
      isSelfWrite: () => false,
      onFlush: (change) => flushes.push(change)
    });

    aggregator.record('songs/a/lyrics.txt');
    vi.advanceTimersByTime(150);
    aggregator.record('songs/a/lyrics.txt');
    aggregator.record('playlists/sunday.json');
    vi.advanceTimersByTime(150);
    expect(flushes).toHaveLength(0);

    vi.advanceTimersByTime(60);
    expect(flushes).toEqual([
      { kinds: ['playlists', 'songs'], paths: ['playlists/sunday.json', 'songs/a/lyrics.txt'] }
    ]);

    aggregator.record('media.json');
    vi.advanceTimersByTime(210);
    expect(flushes).toHaveLength(2);
    expect(flushes[1]).toEqual({ kinds: ['media'], paths: ['media.json'] });
  });

  it('ignores_temp_files_self_writes_and_pending_changes_after_dispose', () => {
    vi.useFakeTimers();
    const onFlushSpy = vi.fn();
    const self_written = path.resolve('/lib', 'songs/b/song.json');
    const aggregator = createChangeAggregator({
      root: '/lib',
      debounceMs: 100,
      isSelfWrite: (abs_path) => abs_path === self_written,
      onFlush: onFlushSpy
    });

    aggregator.record('songs/b/song.json.tmp.123.456.1');
    aggregator.record('songs/b/song.json');
    vi.advanceTimersByTime(150);
    expect(onFlushSpy).not.toHaveBeenCalled();

    aggregator.record('songs/c/lyrics.txt');
    aggregator.dispose();
    vi.advanceTimersByTime(150);
    expect(onFlushSpy).not.toHaveBeenCalled();
  });
});

describe('main/infra/watcher watchLibraryFolder (real filesystem)', () => {
  let root_dir = '';
  let stop: (() => void) | null = null;

  afterEach(async () => {
    stop?.();
    stop = null;
    clearSelfWrites();
    if (root_dir) {
      await fs.rm(root_dir, { recursive: true, force: true });
      root_dir = '';
    }
  });

  it('reports_an_external_edit_once_and_skips_self_writes', async () => {
    root_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-app-watch-'));
    await fs.mkdir(path.join(root_dir, 'songs', 'grace'), { recursive: true });
    const changes: LibraryChange[] = [];
    stop = watchLibraryFolder(root_dir, (change) => changes.push(change), { debounceMs: 150 });
    // Let the native watcher attach before writing.
    await new Promise((resolve) => setTimeout(resolve, 200));

    const self_path = path.join(root_dir, 'songs', 'grace', 'song.json');
    markSelfWrite(self_path);
    await fs.writeFile(self_path, '{}');
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(changes).toHaveLength(0);

    await fs.writeFile(path.join(root_dir, 'songs', 'grace', 'lyrics.txt'), 'Amazing grace');
    await vi.waitFor(() => expect(changes.length).toBeGreaterThan(0), { timeout: 3000 });
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(changes).toHaveLength(1);
    expect(changes[0].kinds).toEqual(['songs']);
    expect(changes[0].paths).toEqual(['songs/grace/lyrics.txt']);
  });
});

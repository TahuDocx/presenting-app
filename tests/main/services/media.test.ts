/**
 * tests/main/services/media -- Unit & integration tests for M5 referenced media library, copy-into-folder, and FFmpeg transcode.
 * Layer: tests/main  Rank: test  (TDD suite written before main/services/media implementation)
 * Invariant: Tests out-of-folder detection, collision-safe copy, transcode (keep/replace original), collections, and corrupt media.json handling.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppFailure } from '../../../src/main/infra/error';
import { getFfmpegPath } from '../../../src/main/infra/ffmpeg';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import {
  copyMediaIntoFolder,
  createMediaCollection,
  importMediaFiles,
  listMedia,
  removeMediaItem,
  setMediaItemCollections,
  setMediaItemLoop,
  transcodeMediaItem
} from '../../../src/main/services/media';

const execFileAsync = promisify(execFile);

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64'
);

describe('main/services/media', () => {
  let library_dir: string;
  let external_dir: string;

  beforeEach(async () => {
    library_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-media-lib-'));
    external_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-media-ext-'));
  });

  afterEach(async () => {
    await fs.rm(library_dir, { recursive: true, force: true });
    await fs.rm(external_dir, { recursive: true, force: true });
  });

  it('initializes_default_collections_and_detects_outside_vs_inside_media_folder', async () => {
    const data_paths = resolveDataPaths(library_dir);
    await fs.mkdir(data_paths.mediaDir, { recursive: true });

    const initial = await listMedia(data_paths, null);
    expect(initial.collections).toEqual(['Backgrounds', 'Foregrounds', 'Stills']);
    expect(initial.items).toEqual([]);

    const inside_file = path.join(data_paths.mediaDir, 'inside.png');
    const outside_file = path.join(external_dir, 'outside.png');
    await fs.writeFile(inside_file, TINY_PNG);
    await fs.writeFile(outside_file, TINY_PNG);

    const { snapshot, imported } = await importMediaFiles(
      data_paths,
      [inside_file, outside_file],
      null,
      'Stills'
    );

    expect(imported).toHaveLength(2);
    expect(snapshot.items).toHaveLength(2);

    const inside_item = snapshot.items.find((item) => item.name === 'inside.png');
    const outside_item = snapshot.items.find((item) => item.name === 'outside.png');
    expect(inside_item?.isOutsideMediaFolder).toBe(false);
    expect(inside_item?.collections).toContain('Stills');
    expect(outside_item?.isOutsideMediaFolder).toBe(true);
    expect(outside_item?.mediaUrl.startsWith('media://local/')).toBe(true);
  });

  it('copies_outside_media_into_media_folder_safely_handling_name_collisions', async () => {
    const data_paths = resolveDataPaths(library_dir);
    await fs.mkdir(data_paths.mediaDir, { recursive: true });

    const existing_target = path.join(data_paths.mediaDir, 'backdrop.png');
    await fs.writeFile(existing_target, TINY_PNG);

    const outside_source = path.join(external_dir, 'backdrop.png');
    await fs.writeFile(outside_source, TINY_PNG);

    const { imported } = await importMediaFiles(data_paths, [outside_source], null);
    const outside_item = imported[0];
    expect(outside_item.isOutsideMediaFolder).toBe(true);

    const copied_snapshot = await copyMediaIntoFolder(data_paths, outside_item.id, null);
    const updated = copied_snapshot.items.find((item) => item.id === outside_item.id);
    expect(updated?.isOutsideMediaFolder).toBe(false);
    expect(path.dirname(updated!.filePath)).toBe(path.resolve(data_paths.mediaDir));
    expect(path.basename(updated!.filePath)).toBe('backdrop-1.png');
    expect((await fs.stat(updated!.filePath)).isFile()).toBe(true);
    // Original outside file remains intact
    expect((await fs.stat(outside_source)).isFile()).toBe(true);
  });

  it('transcodes_non_native_mkv_to_native_h264_mp4_in_media_folder_with_keepOriginal_options', async () => {
    const data_paths = resolveDataPaths(library_dir);
    const source_mkv = path.join(external_dir, 'worship-loop.mkv');

    await execFileAsync(getFfmpegPath(), [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=1:size=160x90:rate=24',
      '-c:v',
      'mpeg4',
      source_mkv
    ]);

    const { imported } = await importMediaFiles(data_paths, [source_mkv], null, 'Backgrounds');
    const source_item = imported[0];
    expect(source_item.codecStatus).toBe('needs-transcode');

    const progress_events: number[] = [];
    const replaced_snapshot = await transcodeMediaItem(
      data_paths,
      source_item.id,
      null,
      { keepOriginal: false },
      (progress) => {
        progress_events.push(progress.percent);
      }
    );

    expect(progress_events[progress_events.length - 1]).toBe(100);
    expect(replaced_snapshot.items).toHaveLength(1);
    const transcoded = replaced_snapshot.items[0];
    expect(transcoded.name).toBe('worship-loop.mp4');
    expect(transcoded.codecStatus).toBe('native');
    expect(transcoded.isOutsideMediaFolder).toBe(false);
    expect(transcoded.collections).toContain('Backgrounds');
    // User source file on disk is still preserved
    expect((await fs.stat(source_mkv)).isFile()).toBe(true);

    // Import second source and test keepOriginal: true
    const second_mkv = path.join(external_dir, 'sermon-bumper.mkv');
    await fs.copyFile(source_mkv, second_mkv);
    const second_import = await importMediaFiles(data_paths, [second_mkv], null);
    const keep_snapshot = await transcodeMediaItem(data_paths, second_import.imported[0].id, null, {
      keepOriginal: true
    });
    expect(keep_snapshot.items.some((item) => item.name === 'sermon-bumper.mkv')).toBe(true);
    expect(keep_snapshot.items.some((item) => item.name === 'sermon-bumper.mp4')).toBe(true);
  }, 30_000);

  it('creates_collections_updates_item_collections_removes_reference_and_rejects_corrupt_json', async () => {
    const data_paths = resolveDataPaths(library_dir);
    const img_path = path.join(external_dir, 'cross.png');
    await fs.writeFile(img_path, TINY_PNG);

    await createMediaCollection(data_paths, 'Easter', null);
    const { imported } = await importMediaFiles(data_paths, [img_path], null);
    const updated_snapshot = await setMediaItemCollections(
      data_paths,
      imported[0].id,
      ['Stills', 'Easter'],
      null
    );
    expect(updated_snapshot.collections).toContain('Easter');
    expect(updated_snapshot.items[0].collections).toEqual(['Stills', 'Easter']);

    const after_remove = await removeMediaItem(data_paths, imported[0].id, null);
    expect(after_remove.items).toHaveLength(0);
    // Removing library reference never deletes the underlying file on disk
    expect((await fs.stat(img_path)).isFile()).toBe(true);

    // Corrupt media.json throws CORRUPT_DATA
    await fs.writeFile(data_paths.mediaFile, '{corrupt json', 'utf8');
    await expect(listMedia(data_paths, null)).rejects.toBeInstanceOf(AppFailure);
  });

  it('persists_per_media_loop_flag_and_rejects_unknown_media_id', async () => {
    const data_paths = resolveDataPaths(library_dir);
    const clip_path = path.join(external_dir, 'pad.mp3');
    await fs.writeFile(clip_path, Buffer.from('ID3'));

    const { imported } = await importMediaFiles(data_paths, [clip_path], null);
    const item_id = imported[0].id;
    expect(imported[0].loop).toBeUndefined();

    const looped = await setMediaItemLoop(data_paths, item_id, true, null);
    expect(looped.items.find((item) => item.id === item_id)?.loop).toBe(true);

    const unlooped = await setMediaItemLoop(data_paths, item_id, false, null);
    expect(unlooped.items.find((item) => item.id === item_id)?.loop).toBe(false);

    // Reloading from disk keeps the persisted loop flag.
    const reloaded = await listMedia(data_paths, null);
    expect(reloaded.items.find((item) => item.id === item_id)?.loop).toBe(false);

    await expect(setMediaItemLoop(data_paths, 'missing-id', true, null)).rejects.toBeInstanceOf(
      AppFailure
    );
  });
});

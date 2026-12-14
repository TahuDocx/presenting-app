/**
 * tests/main/services/backup -- TDD tests for canonical text/JSON backups, media toggle, keep-N rotation, and restore (M33).
 * Layer: tests/main  Rank: test  (verifies main/services/backup Rank 3)
 * Invariant: Automatic close-backups include canonical text/JSON only (never media/, bibles/, library.sqlite, or library.lock), rotate to backupKeepN, and restore never overwrites settings.machine.json.
 */
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolveDataPaths, type DataPaths } from '../../../src/main/infra/paths';
import { extractZipEntries } from '../../../src/main/infra/zip';
import {
  createAutoCloseBackupSync,
  createLibraryBackup,
  listLibraryBackups,
  restoreLibraryBackup
} from '../../../src/main/services/backup';

async function seedLibrary(paths: DataPaths): Promise<void> {
  await fs.mkdir(path.join(paths.songsDir, 'grace'), { recursive: true });
  await fs.mkdir(path.join(paths.presentationsDir, 'sermon'), { recursive: true });
  await fs.mkdir(paths.playlistsDir, { recursive: true });
  await fs.mkdir(paths.templatesDir, { recursive: true });
  await fs.mkdir(paths.stageLayoutsDir, { recursive: true });
  await fs.mkdir(paths.confidenceLayoutsDir, { recursive: true });
  await fs.mkdir(paths.mediaDir, { recursive: true });
  await fs.mkdir(paths.biblesDir, { recursive: true });

  await fs.writeFile(path.join(paths.songsDir, 'grace', 'lyrics.txt'), 'Title: Amazing Grace\n[Verse 1]\nLine 1\n', 'utf8');
  await fs.writeFile(path.join(paths.songsDir, 'grace', 'song.json'), '{"schemaVersion":1,"slug":"grace","title":"Amazing Grace"}', 'utf8');
  await fs.writeFile(path.join(paths.presentationsDir, 'sermon', 'presentation.json'), '{"schemaVersion":1,"slug":"sermon","title":"Sermon"}', 'utf8');
  await fs.writeFile(path.join(paths.playlistsDir, 'sunday.json'), '{"schemaVersion":1,"id":"sunday","name":"Sunday","items":[]}', 'utf8');
  await fs.writeFile(path.join(paths.templatesDir, 'default.json'), '{"schemaVersion":1,"id":"default","name":"Default","elements":[]}', 'utf8');
  await fs.writeFile(path.join(paths.stageLayoutsDir, 'default-stage.json'), '{"schemaVersion":1,"id":"default-stage","name":"Default Stage","items":[]}', 'utf8');
  await fs.writeFile(path.join(paths.confidenceLayoutsDir, 'default.json'), '{"schemaVersion":1,"id":"default","name":"Default"}', 'utf8');
  await fs.writeFile(paths.settingsLibrary, '{"schemaVersion":1,"theme":"dark","backupKeepN":3}', 'utf8');
  await fs.writeFile(paths.settingsMachine, '{"schemaVersion":1,"outputMonitor":"display-99"}', 'utf8');
  await fs.writeFile(paths.sectionTypesFile, '{"schemaVersion":1,"types":[]}', 'utf8');
  await fs.writeFile(paths.shortcutsFile, '{"schemaVersion":1,"bindings":{}}', 'utf8');
  await fs.writeFile(paths.mediaFile, '{"schemaVersion":1,"collections":[],"items":[]}', 'utf8');

  // Excluded by default (must NOT appear in canonical text/JSON backups)
  await fs.writeFile(path.join(paths.mediaDir, 'loop.mp4'), Buffer.from('FAKE_VIDEO_DATA'));
  await fs.writeFile(path.join(paths.biblesDir, 'kjv.sqlite'), Buffer.from('FAKE_BIBLE_DB'));
  await fs.writeFile(paths.libraryDb, Buffer.from('FAKE_FTS_DB'));
  await fs.writeFile(paths.libraryLock, '{"pid":1234}', 'utf8');
}

describe('main/services/backup', () => {
  let tmp_root = '';
  let paths: DataPaths;

  beforeEach(async () => {
    tmp_root = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-app-backup-'));
    paths = resolveDataPaths(tmp_root);
    await seedLibrary(paths);
  });

  afterEach(async () => {
    if (tmp_root) {
      await fs.rm(tmp_root, { recursive: true, force: true });
      tmp_root = '';
    }
  });

  it('creates_canonical_text_json_backup_excluding_media_bibles_sqlite_and_lock_by_default', async () => {
    const info = await createLibraryBackup(paths, { includeMedia: false }, 10);
    expect(info.includeMedia).toBe(false);
    expect(info.filePath.startsWith(paths.backupsDir)).toBe(true);

    const buf = await fs.readFile(info.filePath);
    const names = extractZipEntries(buf).map((e) => e.name);

    expect(names).toContain('songs/grace/lyrics.txt');
    expect(names).toContain('songs/grace/song.json');
    expect(names).toContain('presentations/sermon/presentation.json');
    expect(names).toContain('playlists/sunday.json');
    expect(names).toContain('templates/default.json');
    expect(names).toContain('stagelayouts/default-stage.json');
    expect(names).toContain('confidencelayouts/default.json');
    expect(names).toContain('settings.library.json');
    expect(names).toContain('sectiontypes.json');
    expect(names).toContain('shortcuts.json');
    expect(names).toContain('media.json');

    expect(names.some((n) => n.startsWith('media/'))).toBe(false);
    expect(names.some((n) => n.startsWith('bibles/'))).toBe(false);
    expect(names).not.toContain('library.sqlite');
    expect(names).not.toContain('library.lock');
    expect(names).not.toContain('settings.machine.json');
  });

  it('includes_media_when_requested_and_rotates_auto_close_backups_to_backupKeepN', async () => {
    const with_media = await createLibraryBackup(paths, { includeMedia: true }, 10);
    expect(with_media.includeMedia).toBe(true);
    const media_names = extractZipEntries(await fs.readFile(with_media.filePath)).map((e) => e.name);
    expect(media_names).toContain('media/loop.mp4');
    expect(media_names.some((n) => n.startsWith('bibles/'))).toBe(false);

    // Run 5 rotating close backups with keepN=3 -> only newest 3 backup-*.zip remain in backupsDir.
    for (let i = 0; i < 5; i += 1) {
      createAutoCloseBackupSync(paths, 3, new Date(2026, 11, 14, 12, 0, i));
    }
    const listed = await listLibraryBackups(paths);
    const auto_files = listed.filter((b) => b.fileName.startsWith('backup-'));
    expect(auto_files.length).toBeLessThanOrEqual(3);
  });

  it('restores_canonical_files_without_overwriting_settings_machine_json', async () => {
    const archive = await createLibraryBackup(paths, { includeMedia: false }, 10);

    // Mutate song & library settings, plus set a distinct machine monitor setting.
    await fs.writeFile(path.join(paths.songsDir, 'grace', 'lyrics.txt'), 'CORRUPTED OVERWRITE', 'utf8');
    await fs.writeFile(paths.settingsMachine, '{"schemaVersion":1,"outputMonitor":"display-new-pc"}', 'utf8');

    const restored = await restoreLibraryBackup(paths, archive.filePath);
    expect(restored.restoredFiles).toBeGreaterThanOrEqual(10);

    const lyrics_after = await fs.readFile(path.join(paths.songsDir, 'grace', 'lyrics.txt'), 'utf8');
    expect(lyrics_after).toContain('Title: Amazing Grace');

    const machine_after = await fs.readFile(paths.settingsMachine, 'utf8');
    expect(machine_after).toContain('display-new-pc');
  });
});

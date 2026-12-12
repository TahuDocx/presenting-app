/**
 * tests/main/services/templates -- Unit tests for template seeding, migration, CRUD, and resilient load.
 * Layer: tests/main  Rank: test  (verifies main/services/templates against real temp directories)
 * Invariant: Built-in templates seed once, v0 templates migrate cleanly, corrupt JSON is skipped/flagged, last template cannot be deleted.
 */
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Template } from '../../../src/shared/types';
import {
  deleteTemplate,
  duplicateTemplate,
  listTemplates,
  readTemplate,
  saveTemplate
} from '../../../src/main/services/templates';

describe('main/services/templates', () => {
  let tmp_dir = '';
  let templates_dir = '';

  beforeEach(async () => {
    tmp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-templates-'));
    templates_dir = path.join(tmp_dir, 'templates');
  });

  afterEach(async () => {
    if (tmp_dir) {
      await fs.rm(tmp_dir, { recursive: true, force: true });
    }
  });

  it('seeds_5_built_in_templates_when_directory_is_empty_and_lists_default_song_first', async () => {
    const result = await listTemplates(templates_dir);
    expect(result.corrupt).toEqual([]);
    expect(result.templates.map((t) => t.id)).toEqual([
      'default-song',
      'lower-third',
      'default-scripture',
      'title-card',
      'top-half'
    ]);

    const top_half = result.templates.find((t) => t.id === 'top-half');
    expect(top_half?.name).toBe('Top Half Centered');
    const content_el = top_half?.elements[0];
    expect(content_el?.style.align).toBe('center');
    expect(content_el?.style.stroke).toBe('2px #000000');
    expect(content_el ? content_el.y + content_el.h : 1).toBeLessThanOrEqual(0.5);
    expect(content_el ? content_el.y + content_el.h / 2 : 0).toBeCloseTo(0.25, 4);

    // Files actually materialized on disk so user can inspect/backup them.
    const entries = await fs.readdir(templates_dir);
    expect(entries.sort()).toEqual([
      'default-scripture.json',
      'default-song.json',
      'lower-third.json',
      'title-card.json',
      'top-half.json'
    ]);
  });

  it('migrates_v0_template_json_to_v1_on_read_and_flags_corrupt_or_future_files_on_list', async () => {
    await fs.mkdir(templates_dir, { recursive: true });
    // Legacy v0 template missing transition and schemaVersion=0
    await fs.writeFile(
      path.join(templates_dir, 'legacy-box.json'),
      JSON.stringify({
        schemaVersion: 0,
        id: 'legacy-box',
        name: 'Legacy Box',
        elements: [
          {
            id: 'el-1',
            type: 'content',
            x: 0.1,
            y: 0.2,
            w: 0.8,
            h: 0.6,
            z: 1,
            style: { fontSize: 56 }
          }
        ]
      }),
      'utf8'
    );
    // Corrupt JSON
    await fs.writeFile(path.join(templates_dir, 'broken.json'), '{not-valid-json', 'utf8');
    // Future schema version
    await fs.writeFile(
      path.join(templates_dir, 'future.json'),
      JSON.stringify({ schemaVersion: 99, id: 'future', name: 'Future', elements: [] }),
      'utf8'
    );

    const listed = await listTemplates(templates_dir);
    expect(listed.templates).toHaveLength(1);
    expect(listed.templates[0].id).toBe('legacy-box');
    expect(listed.templates[0].schemaVersion).toBe(1);
    expect(listed.templates[0].transition).toEqual({ type: 'fade', durationMs: 300 });
    expect(listed.corrupt.map((c) => c.fileName).sort()).toEqual(['broken.json', 'future.json']);

    // Migrated file was persisted as v1.
    const disk_raw = JSON.parse(
      await fs.readFile(path.join(templates_dir, 'legacy-box.json'), 'utf8')
    ) as Template;
    expect(disk_raw.schemaVersion).toBe(1);
  });

  it('saves_duplicates_reads_and_deletes_templates_with_path_guard_and_last_template_guard', async () => {
    await listTemplates(templates_dir);

    const custom: Template = {
      schemaVersion: 1,
      id: 'sermon-notes',
      name: 'Sermon Notes',
      transition: { type: 'fade', durationMs: 250 },
      elements: [
        {
          id: 'el-content',
          type: 'content',
          x: 0.06,
          y: 0.12,
          w: 0.88,
          h: 0.76,
          z: 1,
          style: { fontFamily: 'Montserrat', fontSize: 50, color: '#FFFFFF', align: 'left' }
        }
      ]
    };

    const saved = await saveTemplate(templates_dir, custom);
    expect(saved.id).toBe('sermon-notes');
    const reread = await readTemplate(templates_dir, 'sermon-notes');
    expect(reread.name).toBe('Sermon Notes');

    const copy = await duplicateTemplate(templates_dir, 'sermon-notes');
    expect(copy.id).toBe('sermon-notes-copy');
    expect(copy.name).toBe('Sermon Notes (Copy)');

    await deleteTemplate(templates_dir, copy.id);
    await expect(readTemplate(templates_dir, copy.id)).rejects.toThrow();

    // Path traversal rejected
    await expect(readTemplate(templates_dir, '../evil')).rejects.toThrow();
    await expect(deleteTemplate(templates_dir, '../evil')).rejects.toThrow();

    // Cannot delete the last remaining template
    const remaining = await listTemplates(templates_dir);
    for (const item of remaining.templates.slice(1)) {
      await deleteTemplate(templates_dir, item.id);
    }
    await expect(deleteTemplate(templates_dir, remaining.templates[0].id)).rejects.toThrow(
      /last remaining template/i
    );
  });
});

/**
 * tests/main/infra/logging -- Unit tests for rotating file logger.
 * Layer: tests/main  Rank: test  (verifies main/infra/logging)
 * Invariant: Ensures log directory exists, writes ISO-timestamped lines, and rotates at maxBytes.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createLogger } from '../../../src/main/infra/logging';

describe('main/infra/logging', () => {
  let temp_dir: string;

  beforeEach(() => {
    temp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-log-'));
  });

  afterEach(() => {
    fs.rmSync(temp_dir, { recursive: true, force: true });
  });

  it('creates_logs_dir_and_appends_iso_timestamped_lines', () => {
    const logs_dir = path.join(temp_dir, 'nested', 'logs');
    const logger = createLogger(logs_dir);

    expect(fs.existsSync(logs_dir)).toBe(true);
    expect(logger.getLogFilePath()).toBe(path.join(logs_dir, 'app.log'));

    logger.info('Startup complete');
    logger.warn('Fallback font used', { font: 'MissingSans' });
    logger.error('Failed to open file', new Error('ENOENT'));

    const content = fs.readFileSync(logger.getLogFilePath(), 'utf8');
    const lines = content.trim().split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(
      /^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.*Z\] \[INFO\] Startup complete$/
    );
    expect(lines[1]).toContain('[WARN] Fallback font used');
    expect(lines[1]).toContain('MissingSans');
    expect(lines[2]).toContain('[ERROR] Failed to open file');
    expect(lines[2]).toContain('ENOENT');
  });

  it('rotates_log_files_up_to_max_files_when_size_reaches_max_bytes', () => {
    const logs_dir = path.join(temp_dir, 'logs');
    const logger = createLogger(logs_dir, { maxBytes: 120, maxFiles: 2 });

    // Write enough lines to trigger multiple rotations
    for (let idx = 0; idx < 10; idx += 1) {
      logger.info(`Entry number ${idx} with enough padding text to exceed threshold`);
    }

    const active_log = path.join(logs_dir, 'app.log');
    const rotated_1 = path.join(logs_dir, 'app.1.log');
    const rotated_2 = path.join(logs_dir, 'app.2.log');
    const rotated_3 = path.join(logs_dir, 'app.3.log');

    expect(fs.existsSync(active_log)).toBe(true);
    expect(fs.existsSync(rotated_1)).toBe(true);
    expect(fs.existsSync(rotated_2)).toBe(true);
    expect(fs.existsSync(rotated_3)).toBe(false);
    expect(fs.readFileSync(active_log, 'utf8')).toContain('Entry number 9');
  });
});

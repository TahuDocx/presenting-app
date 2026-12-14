/**
 * tests/main/infra/zip -- TDD unit tests for pure-Node ZIP archive writer/reader and zip-slip rejection (M33).
 * Layer: tests/main  Rank: test  (verifies main/infra/zip Rank 1)
 * Invariant: Round-trips UTF-8 paths and binary/text payloads with CRC32 verification and rejects path-traversal or corrupt archives.
 */
import { describe, expect, it } from 'vitest';
import { createZipBuffer, extractZipEntries, sanitizeZipEntryName } from '../../../src/main/infra/zip';

describe('main/infra/zip', () => {
  it('round_trips_nested_utf8_text_and_binary_entries_with_crc32_verification', () => {
    const binary_payload = Buffer.from([0x00, 0x01, 0xff, 0x42, 0x89, 0x50, 0x4e, 0x47]);
    const zip_buf = createZipBuffer([
      { name: 'songs/amazing-grace/lyrics.txt', data: Buffer.from('Title: Amazing Grace\n[Verse 1]\nKasih setia — éàü\n', 'utf8') },
      { name: 'songs/amazing-grace/song.json', data: Buffer.from('{"schemaVersion":1,"title":"Amazing Grace"}', 'utf8') },
      { name: 'media/sample.bin', data: binary_payload },
      { name: 'empty.txt', data: Buffer.alloc(0) }
    ]);

    // Standard PKZIP local header signature `PK\x03\x04`
    expect(zip_buf.subarray(0, 4).toString('binary')).toBe('PK\x03\x04');

    const extracted = extractZipEntries(zip_buf);
    expect(extracted.map((e) => e.name)).toEqual([
      'songs/amazing-grace/lyrics.txt',
      'songs/amazing-grace/song.json',
      'media/sample.bin',
      'empty.txt'
    ]);
    expect(extracted[0].data.toString('utf8')).toContain('Kasih setia — éàü');
    expect(extracted[2].data.equals(binary_payload)).toBe(true);
    expect(extracted[3].data.length).toBe(0);
  });

  it('rejects_zip_slip_traversal_absolute_paths_and_corrupt_crc_archives', () => {
    expect(() => sanitizeZipEntryName('../outside.txt')).toThrow();
    expect(() => sanitizeZipEntryName('songs/../../evil.json')).toThrow();
    expect(() => sanitizeZipEntryName('/etc/passwd')).toThrow();
    expect(() => sanitizeZipEntryName('C:\\Windows\\system.ini')).toThrow();
    expect(sanitizeZipEntryName('songs\\grace\\lyrics.txt')).toBe('songs/grace/lyrics.txt');

    // Corrupt a payload byte inside a valid archive -> CRC32 mismatch must throw.
    const valid = createZipBuffer([
      { name: 'settings.library.json', data: Buffer.from('{"theme":"dark","backupKeepN":10}', 'utf8') }
    ]);
    const tampered = Buffer.from(valid);
    // Flip a bit in the compressed payload area right after the local header (30 + filename length)
    const flip_offset = 30 + 'settings.library.json'.length + 2;
    tampered[flip_offset] = tampered[flip_offset] ^ 0xff;
    expect(() => extractZipEntries(tampered)).toThrow();

    // Non-zip random bytes must fail explicitly.
    expect(() => extractZipEntries(Buffer.from('not a zip file at all'))).toThrow();
  });
});

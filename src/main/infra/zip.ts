/**
 * main/infra/zip -- Zero-dependency PKZIP 2.0 archive writer/reader using node:zlib with CRC32 and zip-slip guards (M33).
 * Layer: main/infra  Rank: 1  (imports error, node:zlib only; zero electron/state)
 * Invariant: Rejects traversal/absolute paths, unsupported compression methods, and CRC32 mismatches explicitly.
 */
import zlib from 'node:zlib';
import { AppFailure, createAppError } from './error';

export interface ZipEntryInput {
  name: string;
  data: Buffer;
}

export interface ZipEntry {
  name: string;
  data: Buffer;
}

const LOCAL_FILE_HEADER_SIG = 0x04034b50;
const CENTRAL_DIR_HEADER_SIG = 0x02014b50;
const EOCD_SIG = 0x06054b50;
const UTF8_FLAG = 0x0800;
const METHOD_STORED = 0;
const METHOD_DEFLATE = 8;

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function computeCrc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function encodeDosTimestamp(date: Date): { time: number; date: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  const dos_date = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const dos_time =
    (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  return { time: dos_time & 0xffff, date: dos_date & 0xffff };
}

/**
 * Normalize and validate a ZIP entry relative path, rejecting zip-slip traversal and absolute/drive paths.
 */
export function sanitizeZipEntryName(raw_name: string): string {
  if (typeof raw_name !== 'string' || raw_name.includes('\0')) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'ZIP entry name is invalid.'));
  }
  const slash_normalized = raw_name.replace(/\\/g, '/').trim();
  if (!slash_normalized) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'ZIP entry name cannot be empty.'));
  }
  if (slash_normalized.startsWith('/') || /^[a-zA-Z]:/.test(slash_normalized)) {
    throw new AppFailure(
      createAppError('INVALID_INPUT', `ZIP entry path must be relative: "${raw_name}"`)
    );
  }
  const segments = slash_normalized.split('/').filter((seg) => seg.length > 0 && seg !== '.');
  if (segments.length === 0 || segments.some((seg) => seg === '..')) {
    throw new AppFailure(
      createAppError('INVALID_INPUT', `ZIP entry path traversal blocked: "${raw_name}"`)
    );
  }
  return segments.join('/');
}

/**
 * Pack `entries` into a standard PKZIP 2.0 `.zip` Buffer readable by Windows Explorer, macOS Archive, and `unzip`.
 */
export function createZipBuffer(
  entries: readonly ZipEntryInput[],
  timestamp: Date = new Date()
): Buffer {
  const dos = encodeDosTimestamp(timestamp);
  const local_chunks: Buffer[] = [];
  const central_chunks: Buffer[] = [];
  let local_offset = 0;

  for (const entry of entries) {
    const safe_name = sanitizeZipEntryName(entry.name);
    const name_buf = Buffer.from(safe_name, 'utf8');
    const raw_data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data);
    const crc = computeCrc32(raw_data);

    let method = METHOD_STORED;
    let payload = raw_data;
    if (raw_data.length > 0) {
      const deflated = zlib.deflateRawSync(raw_data);
      if (deflated.length < raw_data.length) {
        method = METHOD_DEFLATE;
        payload = deflated;
      }
    }

    const local_header = Buffer.alloc(30);
    local_header.writeUInt32LE(LOCAL_FILE_HEADER_SIG, 0);
    local_header.writeUInt16LE(20, 4);
    local_header.writeUInt16LE(UTF8_FLAG, 6);
    local_header.writeUInt16LE(method, 8);
    local_header.writeUInt16LE(dos.time, 10);
    local_header.writeUInt16LE(dos.date, 12);
    local_header.writeUInt32LE(crc, 14);
    local_header.writeUInt32LE(payload.length, 18);
    local_header.writeUInt32LE(raw_data.length, 22);
    local_header.writeUInt16LE(name_buf.length, 26);
    local_header.writeUInt16LE(0, 28);

    local_chunks.push(local_header, name_buf, payload);

    const central_header = Buffer.alloc(46);
    central_header.writeUInt32LE(CENTRAL_DIR_HEADER_SIG, 0);
    central_header.writeUInt16LE(20, 4);
    central_header.writeUInt16LE(20, 6);
    central_header.writeUInt16LE(UTF8_FLAG, 8);
    central_header.writeUInt16LE(method, 10);
    central_header.writeUInt16LE(dos.time, 12);
    central_header.writeUInt16LE(dos.date, 14);
    central_header.writeUInt32LE(crc, 16);
    central_header.writeUInt32LE(payload.length, 20);
    central_header.writeUInt32LE(raw_data.length, 24);
    central_header.writeUInt16LE(name_buf.length, 28);
    central_header.writeUInt16LE(0, 30);
    central_header.writeUInt16LE(0, 32);
    central_header.writeUInt16LE(0, 34);
    central_header.writeUInt16LE(0, 36);
    central_header.writeUInt32LE(0, 38);
    central_header.writeUInt32LE(local_offset, 42);

    central_chunks.push(central_header, name_buf);
    local_offset += local_header.length + name_buf.length + payload.length;
  }

  const central_buf = Buffer.concat(central_chunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(EOCD_SIG, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(central_buf.length, 12);
  eocd.writeUInt32LE(local_offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...local_chunks, central_buf, eocd]);
}

function findEocdOffset(zip_buf: Buffer): number {
  const min_offset = Math.max(0, zip_buf.length - 22 - 65535);
  for (let offset = zip_buf.length - 22; offset >= min_offset; offset -= 1) {
    if (zip_buf.readUInt32LE(offset) === EOCD_SIG) {
      return offset;
    }
  }
  throw new AppFailure(
    createAppError('CORRUPT_DATA', 'Backup file is not a valid ZIP archive (missing EOCD).')
  );
}

/**
 * Extract all file entries from a PKZIP 2.0 buffer, validating paths and CRC32 checksums.
 */
export function extractZipEntries(zip_buf: Buffer): ZipEntry[] {
  if (!Buffer.isBuffer(zip_buf) || zip_buf.length < 22) {
    throw new AppFailure(createAppError('CORRUPT_DATA', 'Backup file is truncated or invalid.'));
  }

  const eocd_offset = findEocdOffset(zip_buf);
  const entry_count = zip_buf.readUInt16LE(eocd_offset + 10);
  const cd_size = zip_buf.readUInt32LE(eocd_offset + 12);
  const cd_offset = zip_buf.readUInt32LE(eocd_offset + 16);

  if (cd_offset + cd_size > eocd_offset) {
    throw new AppFailure(createAppError('CORRUPT_DATA', 'ZIP central directory bounds are corrupt.'));
  }

  const results: ZipEntry[] = [];
  let cursor = cd_offset;

  for (let i = 0; i < entry_count; i += 1) {
    if (cursor + 46 > cd_offset + cd_size) {
      throw new AppFailure(createAppError('CORRUPT_DATA', 'ZIP central directory is truncated.'));
    }
    if (zip_buf.readUInt32LE(cursor) !== CENTRAL_DIR_HEADER_SIG) {
      throw new AppFailure(createAppError('CORRUPT_DATA', 'ZIP central directory header signature mismatch.'));
    }

    const method = zip_buf.readUInt16LE(cursor + 10);
    const expected_crc = zip_buf.readUInt32LE(cursor + 16);
    const comp_size = zip_buf.readUInt32LE(cursor + 20);
    const uncomp_size = zip_buf.readUInt32LE(cursor + 24);
    const name_len = zip_buf.readUInt16LE(cursor + 28);
    const extra_len = zip_buf.readUInt16LE(cursor + 30);
    const comment_len = zip_buf.readUInt16LE(cursor + 32);
    const local_offset = zip_buf.readUInt32LE(cursor + 42);

    const raw_name = zip_buf.subarray(cursor + 46, cursor + 46 + name_len).toString('utf8');
    cursor += 46 + name_len + extra_len + comment_len;

    // Skip explicit directory entries.
    if (raw_name.endsWith('/')) {
      continue;
    }
    const safe_name = sanitizeZipEntryName(raw_name);

    if (local_offset + 30 > zip_buf.length || zip_buf.readUInt32LE(local_offset) !== LOCAL_FILE_HEADER_SIG) {
      throw new AppFailure(createAppError('CORRUPT_DATA', `ZIP local header missing for "${safe_name}".`));
    }

    const local_name_len = zip_buf.readUInt16LE(local_offset + 26);
    const local_extra_len = zip_buf.readUInt16LE(local_offset + 28);
    const data_start = local_offset + 30 + local_name_len + local_extra_len;
    const data_end = data_start + comp_size;

    if (data_end > zip_buf.length) {
      throw new AppFailure(createAppError('CORRUPT_DATA', `ZIP payload truncated for "${safe_name}".`));
    }

    const compressed = zip_buf.subarray(data_start, data_end);
    let data: Buffer;
    if (method === METHOD_STORED) {
      data = Buffer.from(compressed);
    } else if (method === METHOD_DEFLATE) {
      try {
        data = zlib.inflateRawSync(compressed);
      } catch (err) {
        throw new AppFailure(
          createAppError(
            'CORRUPT_DATA',
            `Failed to decompress "${safe_name}" from backup archive.`,
            err instanceof Error ? err.message : String(err)
          )
        );
      }
    } else {
      throw new AppFailure(
        createAppError('CORRUPT_DATA', `Unsupported ZIP compression method (${method}) for "${safe_name}".`)
      );
    }

    if (data.length !== uncomp_size || computeCrc32(data) !== expected_crc) {
      throw new AppFailure(
        createAppError('CORRUPT_DATA', `ZIP CRC32 integrity check failed for "${safe_name}".`)
      );
    }

    results.push({ name: safe_name, data });
  }

  return results;
}

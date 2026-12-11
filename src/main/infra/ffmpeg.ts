/**
 * main/infra/ffmpeg -- Bundled ffmpeg-static & ffprobe-static binary resolver, probe, and MP4 transcode runner.
 * Layer: main/infra  Rank: 1  (imports error, shared/types, ffmpeg-static, ffprobe-static, node:child_process, node:fs, node:path)
 * Invariant: Packaged ASAR binary paths always rewrite app.asar -> app.asar.unpacked; transcodes write atomically via .tmp.mp4.
 */
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpeg_static from 'ffmpeg-static';
import ffprobe_static from 'ffprobe-static';
import type { MediaCodecStatus, MediaKind } from '../../shared/types';
import { AppFailure, createAppError } from './error';

const execFileAsync = promisify(execFile);

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.bmp', '.avif']);
const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.mkv', '.avi', '.wmv', '.m4v']);
const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.ogg', '.aac', '.m4a', '.flac']);

const NATIVE_VIDEO_CODECS = new Set(['h264', 'vp8', 'vp9', 'av1', 'theora']);
const NATIVE_AUDIO_CODECS = new Set(['aac', 'mp3', 'opus', 'vorbis', 'flac', 'pcm_s16le', 'pcm_f32le']);
const NEEDS_TRANSCODE_CONTAINERS = new Set(['.mov', '.mkv', '.avi', '.wmv']);

export interface MediaProbeMetadata {
  kind: MediaKind;
  sizeBytes: number;
  durationSec?: number;
  width?: number;
  height?: number;
  videoCodec?: string;
  audioCodec?: string;
  container?: string;
  codecStatus: MediaCodecStatus;
  codecWarning?: string;
}

export interface TranscodeToMp4Options {
  durationSec?: number;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
}

interface RawFfprobeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  duration?: string;
}

interface RawFfprobeResult {
  format?: {
    format_name?: string;
    duration?: string;
    size?: string;
  };
  streams?: RawFfprobeStream[];
}

/**
 * Rewrite an ASAR-embedded binary path to its unpacked location inside `app.asar.unpacked`.
 */
export function resolveUnpackedBinaryPath(raw_path: string): string {
  return raw_path.replace(/([\\/])app\.asar([\\/])/g, '$1app.asar.unpacked$2');
}

/**
 * Resolve the bundled `ffmpeg` executable path for dev and packaged Electron builds.
 * Side effect: throws `AppFailure('FFMPEG_FAILED')` if `ffmpeg-static` yields an empty path.
 */
export function getFfmpegPath(): string {
  const raw = typeof ffmpeg_static === 'string' ? ffmpeg_static : '';
  if (!raw.trim()) {
    throw new AppFailure(
      createAppError('FFMPEG_FAILED', 'Bundled FFmpeg binary path could not be resolved.')
    );
  }
  return resolveUnpackedBinaryPath(raw);
}

/**
 * Resolve the bundled `ffprobe` executable path for dev and packaged Electron builds.
 * Side effect: throws `AppFailure('FFMPEG_FAILED')` if `ffprobe-static` yields an empty path.
 */
export function getFfprobePath(): string {
  const raw = ffprobe_static && typeof ffprobe_static.path === 'string' ? ffprobe_static.path : '';
  if (!raw.trim()) {
    throw new AppFailure(
      createAppError('FFMPEG_FAILED', 'Bundled FFprobe binary path could not be resolved.')
    );
  }
  return resolveUnpackedBinaryPath(raw);
}

/**
 * Infer broad media kind (`image` | `video` | `audio`) from file extension.
 */
export function inferMediaKindFromPath(file_path: string): MediaKind {
  const ext = path.extname(file_path).toLowerCase();
  if (IMAGE_EXTENSIONS.has(ext)) {
    return 'image';
  }
  if (AUDIO_EXTENSIONS.has(ext)) {
    return 'audio';
  }
  if (VIDEO_EXTENSIONS.has(ext)) {
    return 'video';
  }
  return 'video';
}

/**
 * Classify whether a probed media file plays natively inside Chromium/Electron or needs H.264/AAC MP4 transcode.
 */
export function classifyMediaCodec(
  kind: MediaKind,
  ext: string,
  video_codec?: string,
  audio_codec?: string,
  container?: string
): { codecStatus: MediaCodecStatus; codecWarning?: string } {
  const normalized_ext = ext.toLowerCase();
  const normalized_v = video_codec?.toLowerCase().trim();
  const normalized_a = audio_codec?.toLowerCase().trim();

  if (kind === 'image') {
    if (normalized_ext === '.heic' || normalized_ext === '.tif' || normalized_ext === '.tiff') {
      return {
        codecStatus: 'needs-transcode',
        codecWarning: `${normalized_ext.toUpperCase()} image format is not supported in Chromium`
      };
    }
    return { codecStatus: 'native' };
  }

  if (kind === 'audio') {
    if (normalized_a && !NATIVE_AUDIO_CODECS.has(normalized_a) && normalized_a !== 'pcm_s24le') {
      return {
        codecStatus: 'needs-transcode',
        codecWarning: `Audio codec "${normalized_a}" may not play natively`
      };
    }
    return { codecStatus: 'native' };
  }

  if (NEEDS_TRANSCODE_CONTAINERS.has(normalized_ext)) {
    const codec_label = normalized_v ? `${normalized_ext.toUpperCase()} (${normalized_v})` : normalized_ext.toUpperCase();
    return {
      codecStatus: 'needs-transcode',
      codecWarning: `${codec_label} container may require transcoding to H.264 MP4`
    };
  }

  if (normalized_v && !NATIVE_VIDEO_CODECS.has(normalized_v)) {
    return {
      codecStatus: 'needs-transcode',
      codecWarning: `Video codec "${normalized_v}" is not universally native; transcode to H.264 MP4`
    };
  }

  if (normalized_a && !NATIVE_AUDIO_CODECS.has(normalized_a)) {
    return {
      codecStatus: 'needs-transcode',
      codecWarning: `Audio codec "${normalized_a}" should be transcoded to AAC`
    };
  }

  if (container && container.toLowerCase().includes('matroska') && normalized_ext !== '.webm') {
    return {
      codecStatus: 'needs-transcode',
      codecWarning: 'Matroska container should be transcoded to MP4'
    };
  }

  return { codecStatus: 'native' };
}

function parseFiniteNumber(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}

/**
 * Probe a local media file with bundled `ffprobe` for dimensions, duration, codecs, and Chromium compatibility.
 * Side effect: spawns `ffprobe` subprocess and stats the file on disk.
 */
export async function probeMediaFile(file_path: string): Promise<MediaProbeMetadata> {
  const resolved_path = path.resolve(file_path);
  let stats;
  try {
    stats = await fs.stat(resolved_path);
  } catch (err) {
    throw new AppFailure(
      createAppError(
        'NOT_FOUND',
        `Media file not found: ${resolved_path}`,
        err instanceof Error ? err.message : String(err)
      )
    );
  }

  const ext = path.extname(resolved_path).toLowerCase();
  const base_kind = inferMediaKindFromPath(resolved_path);

  if (base_kind === 'image' && IMAGE_EXTENSIONS.has(ext)) {
    try {
      const ffprobe_path = getFfprobePath();
      const { stdout } = await execFileAsync(ffprobe_path, [
        '-v',
        'quiet',
        '-print_format',
        'json',
        '-show_streams',
        resolved_path
      ]);
      const parsed = JSON.parse(stdout) as RawFfprobeResult;
      const first_stream = parsed.streams?.[0];
      const classification = classifyMediaCodec('image', ext);
      return {
        kind: 'image',
        sizeBytes: stats.size,
        width: parseFiniteNumber(first_stream?.width),
        height: parseFiniteNumber(first_stream?.height),
        codecStatus: classification.codecStatus,
        codecWarning: classification.codecWarning
      };
    } catch {
      return {
        kind: 'image',
        sizeBytes: stats.size,
        ...classifyMediaCodec('image', ext)
      };
    }
  }

  try {
    const ffprobe_path = getFfprobePath();
    const { stdout } = await execFileAsync(ffprobe_path, [
      '-v',
      'quiet',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      resolved_path
    ]);
    const parsed = JSON.parse(stdout) as RawFfprobeResult;
    const streams = parsed.streams ?? [];
    const video_stream = streams.find((stream) => stream.codec_type === 'video');
    const audio_stream = streams.find((stream) => stream.codec_type === 'audio');
    const kind: MediaKind = video_stream ? 'video' : audio_stream ? 'audio' : base_kind;
    const duration_sec =
      parseFiniteNumber(parsed.format?.duration) ??
      parseFiniteNumber(video_stream?.duration) ??
      parseFiniteNumber(audio_stream?.duration);
    const classification = classifyMediaCodec(
      kind,
      ext,
      video_stream?.codec_name,
      audio_stream?.codec_name,
      parsed.format?.format_name
    );

    return {
      kind,
      sizeBytes: stats.size,
      durationSec: duration_sec,
      width: parseFiniteNumber(video_stream?.width),
      height: parseFiniteNumber(video_stream?.height),
      videoCodec: video_stream?.codec_name,
      audioCodec: audio_stream?.codec_name,
      container: parsed.format?.format_name,
      codecStatus: classification.codecStatus,
      codecWarning: classification.codecWarning
    };
  } catch {
    return {
      kind: base_kind,
      sizeBytes: stats.size,
      codecStatus: NEEDS_TRANSCODE_CONTAINERS.has(ext) ? 'needs-transcode' : 'unknown',
      codecWarning: NEEDS_TRANSCODE_CONTAINERS.has(ext)
        ? `${ext.toUpperCase()} file requires MP4 transcode`
        : undefined
    };
  }
}

/**
 * Build deterministic Chromium-compatible H.264 / AAC MP4 FFmpeg transcoding CLI arguments.
 */
export function buildTranscodeToMp4Args(input_path: string, temp_output_path: string): string[] {
  return [
    '-y',
    '-i',
    input_path,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '20',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    '-progress',
    'pipe:1',
    '-nostats',
    temp_output_path
  ];
}

function createTempTranscodePath(output_path: string): string {
  const dir = path.dirname(output_path);
  const base = path.basename(output_path, path.extname(output_path));
  return path.join(dir, `${base}.tmp.${process.pid}.${Date.now()}.mp4`);
}

function parseOutTimeSeconds(line: string): number | null {
  if (line.startsWith('out_time_us=')) {
    const micros = Number(line.slice('out_time_us='.length).trim());
    if (Number.isFinite(micros) && micros >= 0) {
      return micros / 1_000_000;
    }
  }
  if (line.startsWith('out_time_ms=')) {
    const micros_or_ms = Number(line.slice('out_time_ms='.length).trim());
    if (Number.isFinite(micros_or_ms) && micros_or_ms >= 0) {
      return micros_or_ms / 1_000_000;
    }
  }
  return null;
}

async function cleanupFileQuietly(target_path: string): Promise<void> {
  try {
    await fs.rm(target_path, { force: true });
  } catch {
    // Ignore cleanup failures for transient temp files.
  }
}

/**
 * Transcode a media file into a Chromium-native H.264/AAC MP4 using bundled `ffmpeg`.
 * Side effect: spawns `ffmpeg`, streams stdout progress updates, writes temp file, and renames atomically.
 */
export async function transcodeMediaToMp4(
  input_path: string,
  output_path: string,
  options: TranscodeToMp4Options = {}
): Promise<void> {
  if (options.signal?.aborted) {
    throw new AppFailure(createAppError('FFMPEG_FAILED', 'Transcode was cancelled.'));
  }

  const resolved_input = path.resolve(input_path);
  const resolved_output = path.resolve(output_path);
  await fs.mkdir(path.dirname(resolved_output), { recursive: true });

  const temp_output = createTempTranscodePath(resolved_output);
  const ffmpeg_path = getFfmpegPath();
  const args = buildTranscodeToMp4Args(resolved_input, temp_output);

  await new Promise<void>((resolve, reject) => {
    const child = spawn(ffmpeg_path, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });

    let stderr_chunks = '';
    let stdout_buffer = '';
    let cancelled = false;
    let settled = false;

    const finalizeError = async (app_err: AppFailure): Promise<void> => {
      if (settled) {
        return;
      }
      settled = true;
      options.signal?.removeEventListener('abort', onAbort);
      await cleanupFileQuietly(temp_output);
      reject(app_err);
    };

    const onAbort = (): void => {
      cancelled = true;
      try {
        child.kill('SIGKILL');
      } catch {
        child.kill();
      }
    };

    if (options.signal) {
      options.signal.addEventListener('abort', onAbort, { once: true });
    }

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout_buffer += chunk.toString('utf8');
      const lines = stdout_buffer.split(/\r?\n/);
      stdout_buffer = lines.pop() ?? '';

      for (const raw_line of lines) {
        const line = raw_line.trim();
        const elapsed_sec = parseOutTimeSeconds(line);
        if (
          elapsed_sec !== null &&
          options.durationSec &&
          options.durationSec > 0 &&
          options.onProgress
        ) {
          const pct = Math.min(99, Math.max(0, Math.round((elapsed_sec / options.durationSec) * 100)));
          options.onProgress(pct);
        } else if (line === 'progress=end' && options.onProgress) {
          options.onProgress(99);
        }
      }
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      stderr_chunks += chunk.toString('utf8');
      if (stderr_chunks.length > 4096) {
        stderr_chunks = stderr_chunks.slice(-4096);
      }
    });

    child.on('error', (err) => {
      void finalizeError(
        new AppFailure(
          createAppError('FFMPEG_FAILED', 'Failed to launch bundled FFmpeg process.', err.message)
        )
      );
    });

    child.on('close', (code) => {
      if (cancelled || options.signal?.aborted) {
        void finalizeError(
          new AppFailure(createAppError('FFMPEG_FAILED', 'Transcode was cancelled.'))
        );
        return;
      }

      if (code !== 0) {
        void finalizeError(
          new AppFailure(
            createAppError(
              'FFMPEG_FAILED',
              `FFmpeg exited with code ${code ?? 'unknown'}`,
              stderr_chunks.trim() || undefined
            )
          )
        );
        return;
      }

      void (async () => {
        try {
          await fs.rename(temp_output, resolved_output);
          options.onProgress?.(100);
          if (!settled) {
            settled = true;
            options.signal?.removeEventListener('abort', onAbort);
            resolve();
          }
        } catch (err) {
          await finalizeError(
            new AppFailure(
              createAppError(
                'IO_ERROR',
                'Failed to finalize transcoded MP4 file.',
                err instanceof Error ? err.message : String(err)
              )
            )
          );
        }
      })();
    });
  });
}

/**
 * tests/main/infra/ffmpeg -- Unit & binary smoke tests for bundled ffmpeg-static / ffprobe-static wrappers.
 * Layer: tests/main  Rank: test  (TDD suite written before main/infra/ffmpeg implementation)
 * Invariant: Tests asar.unpacked path rewriting, codec classification, real probing/transcoding, and clean cancellation.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildTranscodeToMp4Args,
  classifyMediaCodec,
  getFfmpegPath,
  getFfprobePath,
  probeMediaFile,
  resolveUnpackedBinaryPath,
  transcodeMediaToMp4
} from '../../../src/main/infra/ffmpeg';

const execFileAsync = promisify(execFile);

describe('main/infra/ffmpeg', () => {
  let temp_dir: string;

  beforeEach(async () => {
    temp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-ffmpeg-'));
  });

  afterEach(async () => {
    await fs.rm(temp_dir, { recursive: true, force: true });
  });

  it('rewrites_app_asar_paths_to_app_asar_unpacked_across_platforms_and_is_idempotent', () => {
    expect(
      resolveUnpackedBinaryPath(
        'C:\\Program Files\\Studio\\resources\\app.asar\\node_modules\\ffmpeg-static\\ffmpeg.exe'
      )
    ).toBe(
      'C:\\Program Files\\Studio\\resources\\app.asar.unpacked\\node_modules\\ffmpeg-static\\ffmpeg.exe'
    );

    expect(
      resolveUnpackedBinaryPath(
        '/Applications/Studio.app/Contents/Resources/app.asar/node_modules/ffprobe-static/bin/darwin/arm64/ffprobe'
      )
    ).toBe(
      '/Applications/Studio.app/Contents/Resources/app.asar.unpacked/node_modules/ffprobe-static/bin/darwin/arm64/ffprobe'
    );

    const already_unpacked =
      'C:\\Program Files\\Studio\\resources\\app.asar.unpacked\\node_modules\\ffmpeg-static\\ffmpeg.exe';
    expect(resolveUnpackedBinaryPath(already_unpacked)).toBe(already_unpacked);
  });

  it('resolves_existing_bundled_ffmpeg_and_ffprobe_binaries', async () => {
    const ffmpeg_path = getFfmpegPath();
    const ffprobe_path = getFfprobePath();
    expect((await fs.stat(ffmpeg_path)).isFile()).toBe(true);
    expect((await fs.stat(ffprobe_path)).isFile()).toBe(true);
  });

  it('classifies_chromium_native_formats_vs_codecs_needing_transcode', () => {
    expect(classifyMediaCodec('image', '.png')).toEqual({
      codecStatus: 'native'
    });

    expect(classifyMediaCodec('audio', '.mp3', undefined, 'mp3', 'mp3')).toEqual({
      codecStatus: 'native'
    });

    expect(classifyMediaCodec('video', '.mp4', 'h264', 'aac', 'mov,mp4,m4a,3gp,3g2,mj2')).toEqual({
      codecStatus: 'native'
    });

    expect(classifyMediaCodec('video', '.webm', 'vp9', 'opus', 'matroska,webm')).toEqual({
      codecStatus: 'native'
    });

    const prores_mov = classifyMediaCodec('video', '.mov', 'prores', 'pcm_s16le', 'mov,mp4,m4a');
    expect(prores_mov.codecStatus).toBe('needs-transcode');
    expect(prores_mov.codecWarning).toBeTruthy();

    const hevc_mp4 = classifyMediaCodec('video', '.mp4', 'hevc', 'aac', 'mov,mp4,m4a');
    expect(hevc_mp4.codecStatus).toBe('needs-transcode');

    const mkv = classifyMediaCodec('video', '.mkv', 'h264', 'aac', 'matroska,webm');
    expect(mkv.codecStatus).toBe('needs-transcode');
  });

  it('builds_h264_yuv420p_aac_faststart_ffmpeg_arguments_with_progress', () => {
    const args = buildTranscodeToMp4Args('/in/clip.mov', '/out/clip.tmp.mp4');
    expect(args).toContain('-c:v');
    expect(args).toContain('libx264');
    expect(args).toContain('yuv420p');
    expect(args).toContain('-c:a');
    expect(args).toContain('aac');
    expect(args).toContain('+faststart');
    expect(args).toContain('-progress');
    expect(args[args.length - 1]).toBe('/out/clip.tmp.mp4');
  });

  it('probes_and_transcodes_a_synthetic_mkv_clip_to_native_h264_mp4', async () => {
    const source_mkv = path.join(temp_dir, 'sample.mkv');
    const output_mp4 = path.join(temp_dir, 'sample.mp4');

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

    const probed_mkv = await probeMediaFile(source_mkv);
    expect(probed_mkv.kind).toBe('video');
    expect(probed_mkv.width).toBe(160);
    expect(probed_mkv.height).toBe(90);
    expect(probed_mkv.durationSec).toBeGreaterThan(0.5);
    expect(probed_mkv.codecStatus).toBe('needs-transcode');

    const progress_values: number[] = [];
    await transcodeMediaToMp4(source_mkv, output_mp4, {
      durationSec: probed_mkv.durationSec,
      onProgress: (percent) => {
        progress_values.push(percent);
      }
    });

    expect((await fs.stat(output_mp4)).size).toBeGreaterThan(0);
    expect(progress_values[progress_values.length - 1]).toBe(100);

    const probed_mp4 = await probeMediaFile(output_mp4);
    expect(probed_mp4.codecStatus).toBe('native');
    expect(probed_mp4.videoCodec).toBe('h264');
  }, 30_000);

  it('cancels_running_transcode_via_AbortController_without_leaving_temp_files', async () => {
    const source_mkv = path.join(temp_dir, 'long.mkv');
    const output_mp4 = path.join(temp_dir, 'long.mp4');

    await execFileAsync(getFfmpegPath(), [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=20:size=320x180:rate=30',
      '-c:v',
      'mpeg4',
      source_mkv
    ]);

    const controller = new AbortController();
    setTimeout(() => controller.abort(), 120);

    await expect(
      transcodeMediaToMp4(source_mkv, output_mp4, {
        durationSec: 20,
        signal: controller.signal
      })
    ).rejects.toThrow();

    const entries = await fs.readdir(temp_dir);
    expect(entries.some((name) => name.includes('.tmp'))).toBe(false);
    expect(entries).not.toContain('long.mp4');
  }, 30_000);
});

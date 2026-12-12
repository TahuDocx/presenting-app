/**
 * tests/main/infra/state -- Unit tests for AppState container, OutputState mirror, and sink broadcasting.
 * Layer: tests/main  Rank: test  (verifies main/infra/state)
 * Invariant: AppState initializes OutputState with null background, inherits backgroundPriority, and fans out to live sinks only.
 */
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_LIBRARY_SETTINGS, DEFAULT_MACHINE_SETTINGS } from '../../../src/main/infra/config';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import {
  broadcastOutputState,
  createAppState,
  getOutputState,
  registerOutputSink,
  unregisterOutputSink
} from '../../../src/main/infra/state';
import type { OutputSink } from '../../../src/main/infra/state';
import { DEFAULT_TEMPLATE } from '../../../src/shared/types';
import type { OutputState, Settings } from '../../../src/shared/types';

function makeSettings(
  background_priority: 'slide' | 'media' = 'slide',
  empty_background: Settings['library']['emptyBackground'] = { mode: 'black' },
  logo_media: string | null = null
): Settings {
  return {
    machine: { ...DEFAULT_MACHINE_SETTINGS, remote: { ...DEFAULT_MACHINE_SETTINGS.remote } },
    library: {
      ...DEFAULT_LIBRARY_SETTINGS,
      backgroundPriority: background_priority,
      emptyBackground: empty_background,
      logoMedia: logo_media
    }
  };
}

function makeSampleOutputState(rev = 1): OutputState {
  return {
    showState: 'program',
    background: { kind: 'image', src: 'media://backgrounds/sky.jpg', fit: 'cover' },
    backgroundSource: 'media',
    emptyBackground: null,
    backgroundPriority: 'slide',
    content: {
      id: 'slide-1',
      title: 'Amazing Grace',
      sectionLabel: 'Verse 1',
      lines: ['Amazing grace how sweet the sound']
    },
    audio: { src: null, status: 'idle', volume: 1 },
    template: DEFAULT_TEMPLATE,
    timers: [],
    cleared: { bg: false, content: false, message: false, overlay: false, audio: false },
    rev
  };
}

describe('main/infra/state', () => {
  it('initializes_app_state_with_null_background_and_library_background_priority', () => {
    const paths = resolveDataPaths('C:/temp/presenting-test');
    const slide_settings = makeSettings('slide');
    const slide_state = createAppState(paths, slide_settings);

    expect(slide_state.paths).toBe(paths);
    expect(slide_state.settings).toBe(slide_settings);
    expect(slide_state.sinks.size).toBe(0);
    expect(slide_state.outputState).toEqual({
      showState: 'program',
      clearHeld: false,
      idleOutput: 'black',
      background: null,
      backgroundSource: null,
      emptyBackground: null,
      logoMedia: null,
      backgroundPriority: 'slide',
      content: { id: 'empty', lines: [] },
      audio: { src: null, status: 'idle', volume: 1 },
      template: DEFAULT_TEMPLATE,
      timers: [],
      safeAreaPct: 0,
      cleared: { bg: false, content: false, message: false, overlay: false, audio: false },
      rev: 0
    });
    expect(getOutputState(slide_state)).toBe(slide_state.outputState);

    const media_settings = makeSettings('media');
    const media_state = createAppState(paths, media_settings);
    expect(media_state.outputState.background).toBeNull();
    expect(media_state.outputState.emptyBackground).toBeNull();
    expect(media_state.outputState.backgroundPriority).toBe('media');
  });

  it('resolves_D23_emptyBackground_from_settings_for_black_logo_and_custom_media', () => {
    const paths = resolveDataPaths('C:/temp/presenting-test');

    const logo_unset = createAppState(paths, makeSettings('slide', { mode: 'logo' }, null));
    expect(logo_unset.outputState.emptyBackground).toBeNull();

    const logo_image = createAppState(
      paths,
      makeSettings('slide', { mode: 'logo' }, 'media://logos/church.png')
    );
    expect(logo_image.outputState.emptyBackground).toEqual({
      kind: 'image',
      src: 'media://logos/church.png',
      fit: 'contain',
      muted: true,
      loop: true
    });

    const custom_media = createAppState(
      paths,
      makeSettings('slide', {
        mode: 'media',
        media: { kind: 'video', src: 'media://loops/idle.mp4', fit: 'cover', loop: true }
      })
    );
    expect(custom_media.outputState.emptyBackground).toEqual({
      kind: 'video',
      src: 'media://loops/idle.mp4',
      fit: 'cover',
      loop: true
    });
  });

  it('broadcast_output_state_updates_mirror_and_fans_out_to_multiple_sinks', () => {
    const app_state = createAppState(resolveDataPaths('C:/temp/presenting-test'), makeSettings());
    const sendA = vi.fn();
    const sendB = vi.fn();

    const sink_a: OutputSink = { id: 'output-1', isDestroyed: () => false, send: sendA };
    const sink_b: OutputSink = { id: 'stage', isDestroyed: () => false, send: sendB };

    registerOutputSink(app_state, sink_a);
    registerOutputSink(app_state, sink_b);

    const next_state = makeSampleOutputState(1);
    const returned = broadcastOutputState(app_state, next_state);

    expect(returned).toBe(next_state);
    expect(getOutputState(app_state)).toBe(next_state);
    expect(sendA).toHaveBeenCalledTimes(1);
    expect(sendA).toHaveBeenCalledWith(next_state);
    expect(sendB).toHaveBeenCalledTimes(1);
    expect(sendB).toHaveBeenCalledWith(next_state);
  });

  it('unregisters_sinks_via_cleanup_function_or_unregisterOutputSink', () => {
    const app_state = createAppState(resolveDataPaths('C:/temp/presenting-test'), makeSettings());
    const sendA = vi.fn();
    const sendB = vi.fn();
    const sendC = vi.fn();

    const unsubA = registerOutputSink(app_state, {
      id: 'output-1',
      isDestroyed: () => false,
      send: sendA
    });
    registerOutputSink(app_state, {
      id: 'output-2',
      isDestroyed: () => false,
      send: sendB
    });
    registerOutputSink(app_state, {
      id: 'stage',
      isDestroyed: () => false,
      send: sendC
    });

    unsubA();
    unregisterOutputSink(app_state, 'output-2');
    unregisterOutputSink(app_state, 'non-existent');

    expect(app_state.sinks.size).toBe(1);

    const next_state = makeSampleOutputState(2);
    broadcastOutputState(app_state, next_state);

    expect(sendA).not.toHaveBeenCalled();
    expect(sendB).not.toHaveBeenCalled();
    expect(sendC).toHaveBeenCalledTimes(1);
    expect(sendC).toHaveBeenCalledWith(next_state);
  });

  it('prunes_destroyed_sinks_and_ignores_mid_loop_send_errors', () => {
    const app_state = createAppState(resolveDataPaths('C:/temp/presenting-test'), makeSettings());
    const destroyedSend = vi.fn();
    const throwingSend = vi.fn(() => {
      throw new Error('WebContents destroyed mid-send');
    });
    const healthySend = vi.fn();

    registerOutputSink(app_state, {
      id: 'destroyed-win',
      isDestroyed: () => true,
      send: destroyedSend
    });
    registerOutputSink(app_state, {
      id: 'closing-win',
      isDestroyed: () => false,
      send: throwingSend
    });
    registerOutputSink(app_state, {
      id: 'live-win',
      isDestroyed: () => false,
      send: healthySend
    });

    const next_state = makeSampleOutputState(3);
    const returned = broadcastOutputState(app_state, next_state);

    expect(returned).toBe(next_state);
    expect(getOutputState(app_state)).toBe(next_state);
    expect(destroyedSend).not.toHaveBeenCalled();
    expect(app_state.sinks.has('destroyed-win')).toBe(false);
    expect(throwingSend).toHaveBeenCalledTimes(1);
    expect(healthySend).toHaveBeenCalledTimes(1);
    expect(healthySend).toHaveBeenCalledWith(next_state);
  });
});

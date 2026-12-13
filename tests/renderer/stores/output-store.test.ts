/**
 * tests/renderer/stores/output-store -- Unit tests for useOutputStore state transitions and IPC broadcasts.
 * Layer: tests/renderer  Rank: test  (verifies D21 initial state, clearLayer, and rev broadcasting)
 * Invariant: Store actions increment rev and broadcast OutputState via window.presenter.broadcastOutput.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type { OutputState } from '../../../src/shared/types';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';

function installMockPresenter(): ReturnType<typeof vi.fn<(state: OutputState) => Promise<{ ok: true; data: OutputState }>>> {
  const broadcastOutput = vi.fn(async (state: OutputState) => ({
    ok: true as const,
    data: state
  }));
  const mock_bridge: Partial<PresenterBridge> = {
    broadcastOutput
  };
  Object.defineProperty(window, 'presenter', {
    value: mock_bridge,
    configurable: true,
    writable: true
  });
  return broadcastOutput;
}

describe('useOutputStore', () => {
  let broadcastSpy: ReturnType<typeof installMockPresenter>;

  beforeEach(() => {
    broadcastSpy = installMockPresenter();
    useOutputStore.getState().resetOutput();
    broadcastSpy.mockClear();
  });

  it('initializes_with_null_background_and_rev_0', () => {
    const { outputState } = useOutputStore.getState();
    expect(outputState.background).toBeNull();
    expect(outputState.backgroundSource).toBeNull();
    expect(outputState.rev).toBe(0);
    expect(outputState.showState).toBe('program');
    expect(outputState.backgroundPriority).toBe('slide');
  });

  it('clearLayer_bg_clears_background_preserves_content_increments_rev_and_broadcasts', () => {
    useOutputStore.getState().presentSlide({
      id: 'slide-1',
      lines: ['Great is Thy faithfulness'],
      elements: [
        {
          id: 'slide-bg',
          type: 'media',
          x: 0,
          y: 0,
          w: 1,
          h: 1,
          z: 0,
          src: 'media://slide-bg.mp4',
          isBackground: true,
          style: {}
        }
      ]
    });
    expect(useOutputStore.getState().outputState.background).toEqual({
      kind: 'video',
      src: 'media://slide-bg.mp4',
      fit: 'cover',
      muted: true,
      loop: true
    });
    expect(useOutputStore.getState().outputState.backgroundSource).toBe('slide');

    useOutputStore.getState().setBackground({
      kind: 'video',
      src: 'media://played-bg.mp4'
    });
    expect(useOutputStore.getState().outputState.backgroundSource).toBe('media');
    broadcastSpy.mockClear();

    const rev_before = useOutputStore.getState().outputState.rev;
    useOutputStore.getState().clearLayer('bg');

    const { outputState } = useOutputStore.getState();
    expect(outputState.background).toBeNull();
    expect(outputState.backgroundSource).toBeNull();
    expect(outputState.cleared.bg).toBe(true);
    expect(outputState.cleared.content).toBe(false);
    expect(outputState.content.id).toBe('slide-1');
    expect(outputState.content.lines).toEqual(['Great is Thy faithfulness']);
    expect(outputState.content.elements).toHaveLength(1);
    expect(outputState.rev).toBe(rev_before + 1);
    expect(broadcastSpy).toHaveBeenCalledTimes(1);
    expect(broadcastSpy).toHaveBeenCalledWith(outputState);

    // Presenting a new slide without its own background keeps background null after Clear Background.
    useOutputStore.getState().presentSlide({ id: 'slide-2', lines: ['Morning by morning'] });
    expect(useOutputStore.getState().outputState.cleared.bg).toBe(false);
    expect(useOutputStore.getState().outputState.background).toBeNull();
  });

  it('supports_setOutput_presentSlide_setBackgroundPriority_and_other_clearLayer_targets', () => {
    useOutputStore.getState().setOutput({
      showState: 'logo',
      cleared: { bg: false, content: true, message: false, overlay: false, audio: false }
    });
    expect(useOutputStore.getState().outputState.showState).toBe('logo');
    expect(useOutputStore.getState().outputState.rev).toBe(1);

    useOutputStore.getState().presentSlide(
      { id: 's1', lines: ['Line 1'] },
      { id: 's2', lines: ['Next line'] }
    );
    const after_present = useOutputStore.getState().outputState;
    expect(after_present.showState).toBe('logo');
    expect(after_present.cleared.content).toBe(false);
    expect(after_present.content.id).toBe('s1');
    expect(after_present.nextPreview?.id).toBe('s2');
    expect(after_present.rev).toBe(2);

    useOutputStore.getState().setOutput({ showState: 'program' });
    expect(useOutputStore.getState().outputState.showState).toBe('program');

    useOutputStore.getState().setBackgroundPriority('media');
    expect(useOutputStore.getState().outputState.backgroundPriority).toBe('media');

    useOutputStore.getState().clearLayer('content');
    expect(useOutputStore.getState().outputState.cleared.content).toBe(true);

    useOutputStore.getState().clearLayer('message');
    expect(useOutputStore.getState().outputState.cleared.message).toBe(true);

    useOutputStore.getState().clearLayer('overlay');
    expect(useOutputStore.getState().outputState.cleared.overlay).toBe(true);

    useOutputStore.getState().setOutput({
      audio: { src: 'media://song.mp3', status: 'playing', volume: 0.8 }
    });
    useOutputStore.getState().clearLayer('audio');
    expect(useOutputStore.getState().outputState.cleared.audio).toBe(true);
    expect(useOutputStore.getState().outputState.audio.status).toBe('idle');

    useOutputStore.getState().setBackground({ kind: 'image', src: 'media://bg.jpg' });
    useOutputStore.getState().clearLayer('all');
    const after_all = useOutputStore.getState().outputState;
    expect(after_all.background).toBeNull();
    expect(after_all.cleared).toEqual({
      bg: true,
      content: true,
      message: true,
      overlay: true,
      audio: true
    });
  });

  it('sets_and_preserves_emptyBackground_across_clearLayer_bg_D23', () => {
    expect(useOutputStore.getState().outputState.emptyBackground).toBeNull();

    const custom_fallback = {
      kind: 'image' as const,
      src: 'media://logos/church.png',
      fit: 'contain' as const
    };
    useOutputStore.getState().setEmptyBackground(custom_fallback);
    expect(useOutputStore.getState().outputState.emptyBackground).toEqual(custom_fallback);
    expect(useOutputStore.getState().outputState.rev).toBe(1);

    useOutputStore.getState().setBackground({ kind: 'video', src: 'media://played.mp4' });
    useOutputStore.getState().clearLayer('bg');

    const { outputState } = useOutputStore.getState();
    expect(outputState.background).toBeNull();
    expect(outputState.emptyBackground).toEqual(custom_fallback);
  });

  it('persists_own_bg_slide_across_plain_slides_and_stays_empty_after_clear_D21_D22', () => {
    const own_bg_slide = {
      id: 'own-bg',
      lines: ['Holy, holy, holy'],
      elements: [
        {
          id: 'own-bg-el',
          type: 'image' as const,
          x: 0,
          y: 0,
          w: 1,
          h: 1,
          z: 0,
          src: 'media://own-bg.png',
          isBackground: true,
          style: {}
        }
      ]
    };
    const plain_slide = { id: 'plain-1', lines: ['Amazing grace'] };

    // 1) Open Own-BG slide -> promotes its background to OutputState.background
    useOutputStore.getState().presentSlide(own_bg_slide);
    expect(useOutputStore.getState().outputState.background?.src).toBe('media://own-bg.png');
    expect(useOutputStore.getState().outputState.backgroundSource).toBe('slide');

    // 2) Open Sample Slide 1 (no own bg) -> keeps Own-BG slide's background!
    useOutputStore.getState().presentSlide(plain_slide);
    expect(useOutputStore.getState().outputState.background?.src).toBe('media://own-bg.png');
    expect(useOutputStore.getState().outputState.backgroundSource).toBe('slide');

    // 3) Clear Background -> sets background = null, then open plain slide -> stays empty!
    useOutputStore.getState().clearLayer('bg');
    expect(useOutputStore.getState().outputState.background).toBeNull();
    useOutputStore.getState().presentSlide(plain_slide);
    expect(useOutputStore.getState().outputState.background).toBeNull();
    expect(useOutputStore.getState().outputState.backgroundSource).toBeNull();

    // 4) D22: backgroundPriority='media' keeps active Media Bin background even when Own-BG slide is presented
    useOutputStore.getState().setBackgroundPriority('media');
    useOutputStore.getState().setBackground({ kind: 'video', src: 'media://worship.mp4' });
    useOutputStore.getState().presentSlide(own_bg_slide);
    expect(useOutputStore.getState().outputState.background?.src).toBe('media://worship.mp4');
    expect(useOutputStore.getState().outputState.backgroundSource).toBe('media');

    // After clearing Media Bin background, Own-BG slide restores its background again
    useOutputStore.getState().clearLayer('bg');
    useOutputStore.getState().presentSlide(own_bg_slide);
    expect(useOutputStore.getState().outputState.background?.src).toBe('media://own-bg.png');
    expect(useOutputStore.getState().outputState.backgroundSource).toBe('slide');
  });

  it('holds_black_logo_and_clear_on_presentSlide_and_releases_clear_only_when_requested', () => {
    const slide_a = { id: 'hold-a', lines: ['Amazing grace'] };
    const slide_b = { id: 'hold-b', lines: ['How sweet the sound'] };

    // 1) Black holds across default presentSlide AND releaseClear: true
    useOutputStore.getState().setOutput({ showState: 'black' });
    useOutputStore.getState().presentSlide(slide_a, slide_b);
    expect(useOutputStore.getState().outputState.showState).toBe('black');
    expect(useOutputStore.getState().outputState.content.id).toBe('hold-a');
    expect(useOutputStore.getState().outputState.nextPreview?.id).toBe('hold-b');

    useOutputStore.getState().presentSlide(slide_b, undefined, { releaseClear: true });
    expect(useOutputStore.getState().outputState.showState).toBe('black');
    expect(useOutputStore.getState().outputState.content.id).toBe('hold-b');

    // 2) Logo holds across default presentSlide AND releaseClear: true
    useOutputStore.getState().setOutput({ showState: 'logo' });
    useOutputStore.getState().presentSlide(slide_a, slide_b);
    expect(useOutputStore.getState().outputState.showState).toBe('logo');
    useOutputStore.getState().presentSlide(slide_b, undefined, { releaseClear: true });
    expect(useOutputStore.getState().outputState.showState).toBe('logo');

    // 3) Clear holds across default presentSlide, and returns to program ONLY when releaseClear: true
    useOutputStore.getState().setOutput({ showState: 'clear' });
    useOutputStore.getState().presentSlide(slide_a, slide_b);
    expect(useOutputStore.getState().outputState.showState).toBe('clear');
    expect(useOutputStore.getState().outputState.content.id).toBe('hold-a');

    useOutputStore.getState().presentSlide(slide_b, undefined, { releaseClear: true });
    expect(useOutputStore.getState().outputState.showState).toBe('program');
    expect(useOutputStore.getState().outputState.content.id).toBe('hold-b');
  });

  it('treats_clear_as_individual_and_black_logo_as_mutually_exclusive', () => {
    const store = useOutputStore.getState();

    // 1) Black -> Logo turns Black off and shows Logo; Logo -> Black turns Logo off and shows Black
    store.toggleScreenOverride('black');
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    store.toggleScreenOverride('logo');
    expect(useOutputStore.getState().outputState.showState).toBe('logo');

    store.toggleScreenOverride('black');
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    // 2) Toggling Clear ON while Black is active sets clearHeld without turning Black off
    store.toggleClearHold();
    expect(useOutputStore.getState().outputState.clearHeld).toBe(true);
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    // Switching Black -> Logo preserves clearHeld
    store.toggleScreenOverride('logo');
    expect(useOutputStore.getState().outputState.clearHeld).toBe(true);
    expect(useOutputStore.getState().outputState.showState).toBe('logo');

    // Turning Logo off falls back to 'clear' while clearHeld is true
    store.toggleScreenOverride('logo');
    expect(useOutputStore.getState().outputState.clearHeld).toBe(true);
    expect(useOutputStore.getState().outputState.showState).toBe('clear');

    // Releasing Clear via double-click option returns to 'program' and clears clearHeld
    store.presentSlide({ id: 'reveal-1', lines: ['Show again'] }, undefined, {
      releaseClear: true
    });
    expect(useOutputStore.getState().outputState.clearHeld).toBe(false);
    expect(useOutputStore.getState().outputState.showState).toBe('program');

    // 3) Toggling Clear OFF while Black is active turns clearHeld false without turning Black off
    store.toggleClearHold();
    store.toggleScreenOverride('black');
    expect(useOutputStore.getState().outputState.clearHeld).toBe(true);
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    store.toggleClearHold();
    expect(useOutputStore.getState().outputState.clearHeld).toBe(false);
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    store.toggleScreenOverride('black');
    expect(useOutputStore.getState().outputState.showState).toBe('program');
  });

  it('releases_clear_hold_on_setBackground_only_when_releaseClear_is_true_while_keeping_black_logo', () => {
    const store = useOutputStore.getState();
    const bg_clip = { kind: 'video' as const, src: 'media://worship.mp4', fit: 'cover' as const };

    // Default setBackground preserves Clear hold
    store.setOutput({ showState: 'clear' });
    store.setBackground(bg_clip);
    expect(useOutputStore.getState().outputState.background?.src).toBe('media://worship.mp4');
    expect(useOutputStore.getState().outputState.showState).toBe('clear');

    // Explicit releaseClear: true exits Clear hold back to program
    store.setBackground(bg_clip, { releaseClear: true });
    expect(useOutputStore.getState().outputState.clearHeld).toBe(false);
    expect(useOutputStore.getState().outputState.showState).toBe('program');

    // Black and Logo overrides hold even when releaseClear: true
    store.setOutput({ showState: 'black' });
    store.setBackground(bg_clip, { releaseClear: true });
    expect(useOutputStore.getState().outputState.showState).toBe('black');

    store.setOutput({ showState: 'logo' });
    store.setBackground(bg_clip, { releaseClear: true });
    expect(useOutputStore.getState().outputState.showState).toBe('logo');
  });

  it('seeds_idleOutput_and_clears_it_on_first_presentSlide_or_setBackground', () => {
    const store = useOutputStore.getState();
    expect(store.outputState.idleOutput).toBe('black');

    store.setIdleOutput('logo');
    expect(useOutputStore.getState().outputState.idleOutput).toBe('logo');

    // Presenting a slide clears idleOutput permanently until reset.
    store.presentSlide({ id: 'first-slide', lines: ['Welcome'] });
    expect(useOutputStore.getState().outputState.idleOutput).toBeNull();

    // Resetting and presenting a media background also clears idleOutput.
    store.resetOutput();
    store.setIdleOutput('logo');
    store.setBackground({ kind: 'image', src: 'media://bg.jpg', fit: 'cover' });
    expect(useOutputStore.getState().outputState.idleOutput).toBeNull();
  });

  it('respects_D22_slide_vs_media_backgroundPriority_for_song_slide_background_field', () => {
    const store = useOutputStore.getState();
    const song_bg = { kind: 'image' as const, src: 'media://song-bg.png', fit: 'cover' as const };
    const media_bg = { kind: 'video' as const, src: 'media://live-loop.mp4', fit: 'cover' as const };
    const song_slide = {
      id: 'song-s1',
      lines: ['Amazing grace'],
      background: song_bg
    };

    // D22 default ('slide'): presenting a song slide with its own background overrides Media Bin bg.
    store.setBackgroundPriority('slide');
    store.setBackground(media_bg);
    store.presentSlide(song_slide);
    expect(useOutputStore.getState().outputState.background).toEqual(song_bg);
    expect(useOutputStore.getState().outputState.backgroundSource).toBe('slide');

    // D22 ('media'): active Media Bin background stays on air even when song slide has slideBackground.
    store.setBackgroundPriority('media');
    store.setBackground(media_bg);
    store.presentSlide(song_slide);
    expect(useOutputStore.getState().outputState.background).toEqual(media_bg);
    expect(useOutputStore.getState().outputState.backgroundSource).toBe('media');
  });
});

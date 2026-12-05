/**
 * renderer/views/control/DevHarnessRoot -- M0.1 Control studio dev-harness root with inline OutputView.
 * Layer: renderer/views/control  Rank: 6  (composes render/OutputView and model/stores/output-store)
 * Invariant: Preserves M0 titlebar/shortcut diagnostics and demonstrates D21/D22 present-loop behavior.
 */
import type { CSSProperties } from 'react';
import type { PresenterBridge } from '../../../shared/ipc';
import type { AppInfo, BackgroundSpec, LayoutElement, SlideContent } from '../../../shared/types';
import { useOutputStore } from '../../model/stores/output-store';
import { OutputView } from '../../render/OutputView';

export interface DevHarnessRootProps {
  lastShortcut?: string;
  appInfo?: AppInfo | null;
}

const SAMPLE_SLIDE_BG_SRC =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1920 1080'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%25' stop-color='%231b263b'/><stop offset='100%25' stop-color='%23415a77'/></linearGradient></defs><rect width='1920' height='1080' fill='url(%23g)'/></svg>";

const SAMPLE_PLAYED_BG_SRC =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1920 1080'><defs><linearGradient id='g2' x1='0' y1='0' x2='1' y2='1'><stop offset='0%25' stop-color='%235a189a'/><stop offset='100%25' stop-color='%239d4edd'/></linearGradient></defs><rect width='1920' height='1080' fill='url(%23g2)'/></svg>";

const SHARED_SLIDE_ELEMENTS: LayoutElement[] = [
  {
    id: 'harness-slide-bg',
    type: 'image',
    x: 0,
    y: 0,
    w: 1,
    h: 1,
    z: 0,
    src: SAMPLE_SLIDE_BG_SRC,
    isBackground: true,
    style: {}
  },
  {
    id: 'harness-slide-content',
    type: 'content',
    x: 0.08,
    y: 0.14,
    w: 0.84,
    h: 0.72,
    z: 2,
    style: {
      fontFamily: 'Inter, sans-serif',
      fontSize: 64,
      fontWeight: 600,
      color: '#FFFFFF',
      align: 'center',
      lineHeight: 1.25,
      shadow: '0 4px 20px rgba(0, 0, 0, 0.75)'
    }
  }
];

const SAMPLE_SLIDE_1: SlideContent = {
  id: 'harness-slide-1',
  title: 'Sample Slide 1',
  lines: ['Amazing grace how sweet the sound', 'That saved a wretch like me'],
  copyright: 'Public Domain'
};

const SAMPLE_SLIDE_2: SlideContent = {
  id: 'harness-slide-2',
  title: 'Sample Slide 2',
  lines: ['I once was lost but now am found', 'Was blind but now I see'],
  copyright: 'Public Domain'
};

const OWN_BG_SLIDE_A: SlideContent = {
  id: 'harness-own-bg-1',
  title: 'Own-BG Slide A',
  lines: ['Holy, holy, holy', 'Lord God Almighty'],
  copyright: 'Public Domain',
  elements: SHARED_SLIDE_ELEMENTS
};

const OWN_BG_SLIDE_B: SlideContent = {
  id: 'harness-own-bg-2',
  title: 'Own-BG Slide B',
  lines: ['Early in the morning', 'Our song shall rise to Thee'],
  copyright: 'Public Domain',
  elements: SHARED_SLIDE_ELEMENTS
};

const SAMPLE_LOGO_BG_SRC =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 450'><rect width='800' height='450' fill='%230D0B08'/><circle cx='400' cy='225' r='90' fill='none' stroke='%23EC9C14' stroke-width='8'/><text x='400' y='238' text-anchor='middle' fill='%23FAFAF9' font-size='44' font-family='sans-serif'>CHURCH LOGO</text></svg>";

const SAMPLE_CUSTOM_EMPTY_BG_SRC =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1920 1080'><defs><linearGradient id='g3' x1='0' y1='0' x2='1' y2='1'><stop offset='0%25' stop-color='%230f172a'/><stop offset='100%25' stop-color='%231e293b'/></linearGradient></defs><rect width='1920' height='1080' fill='url(%23g3)'/></svg>";

const SAMPLE_PLAYED_BACKGROUND: BackgroundSpec = {
  kind: 'image',
  src: SAMPLE_PLAYED_BG_SRC,
  fit: 'cover'
};

const BUTTON_STYLE: CSSProperties = {
  height: 28,
  padding: '0 10px',
  borderRadius: 6,
  border: '1px solid #474339',
  background: '#2B2622',
  color: '#FAFAF9',
  fontSize: 12,
  fontWeight: 500,
  cursor: 'pointer'
};

function getPresenter(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

/**
 * Render the M0.1 studio dev-harness root with custom titlebar, present-loop controls,
 * and an inline 16:9 OutputView preview.
 * Side effect: invokes window control and output broadcast IPC via window.presenter.
 */
export function DevHarnessRoot({ lastShortcut = 'None', appInfo = null }: DevHarnessRootProps) {
  const output_state = useOutputStore((store) => store.outputState);
  const presentSlide = useOutputStore((store) => store.presentSlide);
  const setBackground = useOutputStore((store) => store.setBackground);
  const setEmptyBackground = useOutputStore((store) => store.setEmptyBackground);
  const setBackgroundPriority = useOutputStore((store) => store.setBackgroundPriority);
  const clearLayer = useOutputStore((store) => store.clearLayer);

  const is_darwin = appInfo?.platform === 'darwin';
  const has_media_background = output_state.backgroundSource === 'media';
  const next_priority = output_state.backgroundPriority === 'slide' ? 'media' : 'slide';
  const empty_bg_label =
    output_state.emptyBackground === null
      ? 'black'
      : output_state.emptyBackground.src === SAMPLE_LOGO_BG_SRC
        ? 'logo'
        : 'custom';
  const bg_status_label =
    output_state.background !== null
      ? (output_state.backgroundSource ?? 'played')
      : `empty(${empty_bg_label})`;

  const cycleEmptyBackground = (): void => {
    if (output_state.emptyBackground === null) {
      setEmptyBackground({ kind: 'image', src: SAMPLE_LOGO_BG_SRC, fit: 'contain' });
    } else if (output_state.emptyBackground.src === SAMPLE_LOGO_BG_SRC) {
      setEmptyBackground({ kind: 'image', src: SAMPLE_CUSTOM_EMPTY_BG_SRC, fit: 'cover' });
    } else {
      setEmptyBackground(null);
    }
  };

  return (
    <div
      data-testid="studio-workspace"
      onContextMenu={(event) => event.preventDefault()}
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: '#0D0B08',
        color: '#FAFAF9'
      }}
    >
      <header
        className="m0-drag-region"
        style={{
          height: 36,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: is_darwin ? '0 12px 0 80px' : '0 0 0 12px',
          background: '#0D0B08',
          borderBottom: '1px solid #2B2622'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              background: '#EC9C14',
              display: 'inline-block'
            }}
          />
          <span style={{ fontSize: 13, fontWeight: 600, letterSpacing: '0.01em' }}>
            presenting-app
          </span>
          <span style={{ fontSize: 11, color: '#ACA59A' }}>M0.1 Present-Loop Harness</span>
        </div>

        <div
          className="m0-no-drag"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          <span
            data-testid="last-shortcut"
            style={{
              fontSize: 11,
              fontFamily: 'monospace',
              padding: '2px 8px',
              borderRadius: 4,
              background: '#1E1B15',
              border: '1px solid #474339',
              color: '#D8D5CF'
            }}
          >
            {lastShortcut}
          </span>

          {!is_darwin && (
            <div style={{ display: 'flex', height: 36 }}>
              <button
                type="button"
                aria-label="Minimize"
                onClick={() => void getPresenter()?.minimizeWindow()}
                style={{
                  width: 42,
                  height: 36,
                  border: 'none',
                  background: 'transparent',
                  color: '#D8D5CF',
                  cursor: 'pointer'
                }}
              >
                ─
              </button>
              <button
                type="button"
                aria-label="Maximize"
                onClick={() => void getPresenter()?.maximizeWindow()}
                style={{
                  width: 42,
                  height: 36,
                  border: 'none',
                  background: 'transparent',
                  color: '#D8D5CF',
                  cursor: 'pointer'
                }}
              >
                □
              </button>
              <button
                type="button"
                aria-label="Close"
                onClick={() => void getPresenter()?.closeWindow()}
                style={{
                  width: 42,
                  height: 36,
                  border: 'none',
                  background: 'transparent',
                  color: '#D8D5CF',
                  cursor: 'pointer'
                }}
              >
                ✕
              </button>
            </div>
          )}
        </div>
      </header>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 8,
          padding: '8px 14px',
          background: '#16130F',
          borderBottom: '1px solid #2B2622'
        }}
      >
        <button
          type="button"
          style={BUTTON_STYLE}
          onClick={() => presentSlide(SAMPLE_SLIDE_1, SAMPLE_SLIDE_2)}
        >
          Sample Slide 1
        </button>
        <button type="button" style={BUTTON_STYLE} onClick={() => presentSlide(SAMPLE_SLIDE_2)}>
          Sample Slide 2
        </button>
        <button
          type="button"
          style={BUTTON_STYLE}
          onClick={() => presentSlide(OWN_BG_SLIDE_A, OWN_BG_SLIDE_B)}
        >
          Own-BG Slide A
        </button>
        <button type="button" style={BUTTON_STYLE} onClick={() => presentSlide(OWN_BG_SLIDE_B)}>
          Own-BG Slide B
        </button>
        <button
          type="button"
          style={BUTTON_STYLE}
          onClick={() => setBackground(has_media_background ? null : SAMPLE_PLAYED_BACKGROUND)}
        >
          Toggle Played Background
        </button>
        <button type="button" style={BUTTON_STYLE} onClick={() => clearLayer('bg')}>
          Clear Background
        </button>
        <button type="button" style={BUTTON_STYLE} onClick={() => clearLayer('content')}>
          Clear Slide
        </button>
        <button
          type="button"
          style={BUTTON_STYLE}
          onClick={() => setBackgroundPriority(next_priority)}
        >
          {`backgroundPriority: ${output_state.backgroundPriority}`}
        </button>
        <button type="button" style={BUTTON_STYLE} onClick={cycleEmptyBackground}>
          {`emptyBackground: ${empty_bg_label}`}
        </button>
        <button
          type="button"
          style={BUTTON_STYLE}
          onClick={() => {
            window.location.hash = '#ui';
          }}
        >
          UI Gallery (#ui)
        </button>
        <span style={{ marginLeft: 'auto', fontSize: 11, color: '#ACA59A', fontFamily: 'monospace' }}>
          {`rev=${output_state.rev} · bg=${bg_status_label}`}
        </span>
      </div>

      <main
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          background: '#1E1B15',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 880,
            borderRadius: 8,
            overflow: 'hidden',
            border: '1px solid #474339',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.55)'
          }}
        >
          <OutputView state={output_state} />
        </div>
      </main>
    </div>
  );
}

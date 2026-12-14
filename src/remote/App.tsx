/**
 * remote/App -- Mobile-first PIN-gated wireless remote SPA (M18 layout + M19 Control | Service | Song | Bible tabs).
 * Layer: remote  Rank: 2  (imports shared/types, RemoteTabs, remote-model, react; zero desktop renderer or main imports)
 * Invariant: Pure WebSocket mirror of OutputState + service snapshot; buttons emit typed RemoteCommands, reads use queries.
 */
import IconAlignLeft from '@tabler/icons-react/icons/IconAlignLeft';
import IconArrowsSort from '@tabler/icons-react/icons/IconArrowsSort';
import IconChevronLeft from '@tabler/icons-react/icons/IconChevronLeft';
import IconChevronRight from '@tabler/icons-react/icons/IconChevronRight';
import IconChevronsRight from '@tabler/icons-react/icons/IconChevronsRight';
import IconCircleDot from '@tabler/icons-react/icons/IconCircleDot';
import IconClock from '@tabler/icons-react/icons/IconClock';
import IconLock from '@tabler/icons-react/icons/IconLock';
import IconMusic from '@tabler/icons-react/icons/IconMusic';
import IconPhoto from '@tabler/icons-react/icons/IconPhoto';
import IconSquare from '@tabler/icons-react/icons/IconSquare';
import IconSquareFilled from '@tabler/icons-react/icons/IconSquareFilled';
import IconTypography from '@tabler/icons-react/icons/IconTypography';
import IconX from '@tabler/icons-react/icons/IconX';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type {
  LayerClearedFlags,
  OutputState,
  RemoteCommand,
  RemoteQuery,
  RemoteQueryData,
  RemoteServiceSnapshot,
  RemoteWsServerMessage,
  ShowState,
  WindowsOpenState
} from '../shared/types';
import type { RemoteTab } from './remote-model';
import {
  ArrangementPanel,
  BiblePanel,
  CountdownSection,
  RemotePrompt,
  RemoteTabBar,
  ServicePanel,
  SongPanel
} from './RemoteTabs';
import type { RemotePromptKind } from './RemoteTabs';

const TOKEN_STORAGE_KEY = 'presenting_remote_token';
/** Matches the remote.css breakpoints where the Control content sits in the right icon rail. */
const WIDE_LAYOUT_QUERY = '(min-width: 700px), (min-width: 640px) and (max-height: 500px)';
const QUERY_TIMEOUT_MS = 10_000;

interface PendingQuery {
  resolve: (data: RemoteQueryData) => void;
  reject: (err: Error) => void;
  timer: number;
}

/**
 * Track whether the viewport uses the wide (rail) layout. Falls back to narrow when matchMedia is absent.
 */
function useWideLayout(): boolean {
  const [is_wide, setIsWide] = useState(() =>
    typeof window.matchMedia === 'function' ? window.matchMedia(WIDE_LAYOUT_QUERY).matches : false
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return;
    }
    const media = window.matchMedia(WIDE_LAYOUT_QUERY);
    const onChange = (): void => setIsWide(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return is_wide;
}

interface PinAuthResponse {
  token?: string;
  code?: 'INVALID_PIN' | 'LOCKED_OUT' | string;
  remainingAttempts?: number;
  retryAfterSeconds?: number;
  message?: string;
}

type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

const SHOW_STATE_OPTIONS: Array<{
  id: 'clear' | 'black' | 'logo';
  label: string;
  icon: ReactNode;
}> = [
  { id: 'clear', label: 'Clear', icon: <IconSquare size={18} stroke={2} /> },
  { id: 'black', label: 'Black', icon: <IconSquareFilled size={18} stroke={2} /> },
  { id: 'logo', label: 'Logo', icon: <IconCircleDot size={18} stroke={2} /> }
];

function buildWebSocketUrl(token: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
}

export function RemoteApp() {
  const [token, setToken] = useState<string | null>(() => {
    try {
      return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [pin_input, setPinInput] = useState('');
  const [pin_length, setPinLength] = useState(6);
  const [auth_error, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [conn_status, setConnStatus] = useState<ConnectionStatus>('disconnected');
  const [output_state, setOutputState] = useState<OutputState | null>(null);
  const [outputs_open, setOutputsOpen] = useState<Partial<WindowsOpenState>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [service, setService] = useState<RemoteServiceSnapshot | null>(null);
  const [tab, setTab] = useState<RemoteTab>('control');
  const [prompt, setPrompt] = useState<RemotePromptKind | null>(null);
  const closePrompt = useCallback(() => setPrompt(null), []);
  const [arrangement_open, setArrangementOpen] = useState(false);
  const closeArrangement = useCallback(() => setArrangementOpen(false), []);
  const is_wide = useWideLayout();

  const ws_ref = useRef<WebSocket | null>(null);
  const reconnect_timer_ref = useRef<number | null>(null);
  const pending_queries_ref = useRef(new Map<number, PendingQuery>());
  const next_query_id_ref = useRef(1);

  const rejectPendingQueries = useCallback((reason: string) => {
    for (const pending of pending_queries_ref.current.values()) {
      window.clearTimeout(pending.timer);
      pending.reject(new Error(reason));
    }
    pending_queries_ref.current.clear();
  }, []);

  const clearSession = useCallback((reason?: string) => {
    try {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage errors in private browsing modes.
    }
    setToken(null);
    setOutputState(null);
    setService(null);
    setConnStatus('disconnected');
    if (reason) {
      setAuthError(reason);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch('/api/health')
      .then((res) => (res.ok ? (res.json() as Promise<{ pinLength?: number }>) : null))
      .then((data) => {
        if (active && data && typeof data.pinLength === 'number') {
          setPinLength(data.pinLength);
        }
      })
      .catch(() => {
        // Ignore transient health lookup failure.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!token) {
      ws_ref.current?.close();
      ws_ref.current = null;
      return;
    }

    let cancelled = false;
    let revoked_by_server = false;

    const connect = (): void => {
      if (cancelled) {
        return;
      }
      let did_open = false;
      setConnStatus('connecting');
      const ws = new WebSocket(buildWebSocketUrl(token));
      ws_ref.current = ws;

      ws.addEventListener('open', () => {
        if (cancelled) {
          ws.close();
          return;
        }
        did_open = true;
        setConnStatus('connected');
        setNotice(null);
      });

      ws.addEventListener('message', (event) => {
        let msg: RemoteWsServerMessage | null = null;
        try {
          msg = JSON.parse(String(event.data)) as RemoteWsServerMessage;
        } catch {
          return;
        }
        if (!msg) {
          return;
        }
        if (msg.type === 'state') {
          setOutputState((prev) => {
            if (prev && msg.outputState.rev < prev.rev) {
              return prev;
            }
            return msg.outputState;
          });
          if (msg.outputsOpen) {
            setOutputsOpen(msg.outputsOpen);
          }
          return;
        }
        if (msg.type === 'service') {
          setService(msg.service);
          return;
        }
        if (msg.type === 'queryResult') {
          const pending = pending_queries_ref.current.get(msg.id);
          if (pending) {
            pending_queries_ref.current.delete(msg.id);
            window.clearTimeout(pending.timer);
            if (msg.ok) {
              pending.resolve(msg.data);
            } else {
              pending.reject(new Error(msg.error));
            }
          }
          return;
        }
        if (msg.type === 'revoked') {
          revoked_by_server = true;
          clearSession(msg.reason || 'Session revoked. Enter PIN to reconnect.');
          return;
        }
        if (msg.type === 'error') {
          setNotice(msg.message);
        }
      });

      ws.addEventListener('close', (event) => {
        if (ws_ref.current === ws) {
          ws_ref.current = null;
        }
        rejectPendingQueries('Connection to Control lost');
        if (cancelled || revoked_by_server) {
          return;
        }
        if (event.code === 4001) {
          clearSession('Session closed by operator. Enter PIN to reconnect.');
          return;
        }
        // Handshake failed before opening (e.g., HTTP 401 for expired/revoked token): return to PIN screen.
        if (!did_open) {
          clearSession('Session expired or invalid. Enter PIN again.');
          return;
        }
        setConnStatus('disconnected');
        reconnect_timer_ref.current = window.setTimeout(connect, 1500);
      });
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnect_timer_ref.current !== null) {
        window.clearTimeout(reconnect_timer_ref.current);
        reconnect_timer_ref.current = null;
      }
      ws_ref.current?.close();
      ws_ref.current = null;
      rejectPendingQueries('Disconnected');
    };
  }, [token, clearSession, rejectPendingQueries]);

  const sendCommand = useCallback((command: RemoteCommand) => {
    const ws = ws_ref.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      setNotice('Reconnecting to Control…');
      return;
    }
    ws.send(JSON.stringify({ type: 'command', command }));
  }, []);

  const sendQuery = useCallback((query: RemoteQuery): Promise<RemoteQueryData> => {
    const ws = ws_ref.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('Not connected to Control'));
    }
    const id = next_query_id_ref.current;
    next_query_id_ref.current += 1;
    return new Promise<RemoteQueryData>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        pending_queries_ref.current.delete(id);
        reject(new Error('Control did not answer in time'));
      }, QUERY_TIMEOUT_MS);
      pending_queries_ref.current.set(id, { resolve, reject, timer });
      ws.send(JSON.stringify({ type: 'query', id, query }));
    });
  }, []);

  const handlePinSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    const cleaned = pin_input.replace(/\D/g, '');
    if (cleaned.length < 4 || submitting) {
      setAuthError(`Enter the ${pin_length}-digit PIN shown in Control.`);
      return;
    }
    setSubmitting(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/auth/pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: cleaned })
      });
      const data = (await res.json()) as PinAuthResponse;
      if (!res.ok || !data.token) {
        if (data.code === 'LOCKED_OUT') {
          const secs = data.retryAfterSeconds ?? 60;
          setAuthError(`Too many failed attempts. Locked for ${secs}s.`);
        } else if (typeof data.remainingAttempts === 'number') {
          setAuthError(`Incorrect PIN (${data.remainingAttempts} attempts remaining).`);
        } else {
          setAuthError(data.message ?? 'Could not authenticate.');
        }
        setPinInput('');
        return;
      }
      try {
        window.sessionStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      } catch {
        // Ignore storage failures.
      }
      setPinInput('');
      setAuthError(null);
      setToken(data.token);
    } catch {
      setAuthError('Cannot reach Control server on this Wi-Fi network.');
    } finally {
      setSubmitting(false);
    }
  };

  const deck_arrangement = output_state?.deckArrangement ?? null;

  useEffect(() => {
    if (!deck_arrangement) {
      setArrangementOpen(false);
    }
  }, [deck_arrangement]);

  if (!token) {
    return (
      <main className="remote-shell remote-auth-shell" data-testid="remote-pin-screen">
        <div className="remote-auth-card">
          <div className="remote-auth-brand">
            <span className="remote-brand-mark" aria-hidden="true">
              P
            </span>
            <div>
              <h1 className="remote-title">Presenting Remote</h1>
              <p className="remote-subtitle">LAN Wireless Control · PIN Required</p>
            </div>
          </div>

          <form className="remote-pin-form" onSubmit={(e) => void handlePinSubmit(e)}>
            <label className="remote-pin-label" htmlFor="remote-pin-input">
              {pin_length}-DIGIT ACCESS PIN
            </label>
            <input
              id="remote-pin-input"
              data-testid="remote-pin-input"
              className="remote-pin-input"
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={8}
              placeholder={'•'.repeat(pin_length)}
              value={pin_input}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
              autoFocus
            />

            {auth_error && (
              <div className="remote-auth-error" role="alert" data-testid="remote-pin-error">
                {auth_error}
              </div>
            )}

            <button
              type="submit"
              className="remote-btn remote-btn--primary remote-btn--full"
              data-testid="remote-pin-submit"
              disabled={submitting}
            >
              {submitting ? 'Connecting…' : 'Connect to Control'}
            </button>
          </form>

          <p className="remote-trust-note">
            Plaintext LAN connection. Use only on a trusted church Wi-Fi or A/V VLAN.
          </p>
        </div>
      </main>
    );
  }

  const current_content = output_state?.content;
  const current_lines = current_content?.lines ?? [];
  const next_preview = output_state?.nextPreview ?? null;
  const deck_sections = output_state?.deckSections ?? [];
  const show_state: ShowState = output_state?.showState ?? 'program';
  const clear_held = Boolean(output_state?.clearHeld);
  const cleared = output_state?.cleared ?? {
    bg: false,
    content: false,
    message: false,
    overlay: false,
    audio: false
  };
  const content_active =
    !cleared.content && (current_lines.length > 0 || (current_content?.elements?.length ?? 0) > 0);
  const bg_active =
    Boolean(output_state?.background) || (!cleared.bg && Boolean(output_state?.emptyBackground));
  const msg_active = !cleared.message && Boolean(output_state?.message?.visible);
  const overlay_active =
    !cleared.overlay &&
    (Boolean(output_state?.alert?.visible) ||
      Boolean(output_state?.timers.some((timer) => timer.showOnOutput)) ||
      Boolean(output_state?.props?.some((prop) => prop.visible)));
  const audio_active =
    !cleared.audio && Boolean(output_state && output_state.audio.status !== 'idle');

  const active_layers: ReadonlyArray<{
    id: keyof LayerClearedFlags;
    label: string;
    active: boolean;
    icon: ReactNode;
  }> = [
    {
      id: 'content',
      label: 'Content',
      active: content_active,
      icon: <IconTypography size={18} stroke={2} />
    },
    {
      id: 'bg',
      label: 'Bg',
      active: bg_active,
      icon: <IconPhoto size={18} stroke={2} />
    },
    {
      id: 'message',
      label: 'Msg',
      active: msg_active,
      icon: <IconAlignLeft size={18} stroke={2} />
    },
    {
      id: 'overlay',
      label: 'Overlay',
      active: overlay_active,
      icon: <IconClock size={18} stroke={2} />
    },
    {
      id: 'audio',
      label: 'Audio',
      active: audio_active,
      icon: <IconMusic size={18} stroke={2} />
    }
  ];
  const active_layer_count = active_layers.filter((item) => item.active).length;
  const slide_counter =
    current_content?.slideNumber && current_content?.totalSlides
      ? `${current_content.slideNumber} / ${current_content.totalSlides}`
      : '—';
  const current_section = current_content?.sectionLabel
    ? `CURRENT · ${current_content.sectionLabel.toUpperCase()}`
    : 'CURRENT SLIDE';
  const next_section = next_preview?.sectionLabel
    ? `NEXT · ${next_preview.sectionLabel.toUpperCase()}`
    : 'NEXT SLIDE';
  const is_output_open = Boolean(outputs_open.output);
  // Phone: tabs. Tablet / desktop: rail + Service column, Song / Bible open as prompts.
  const active_tab: RemoteTab | null = is_wide ? null : tab;
  const show_controls = is_wide || active_tab === 'control';
  const open_prompt = is_wide ? prompt : null;
  const live_badge_label =
    show_state === 'black'
      ? 'BLACK'
      : show_state === 'logo'
        ? 'LOGO'
        : clear_held || show_state === 'clear'
          ? 'CLEAR'
          : 'LIVE';

  return (
    <main className="remote-shell" data-testid="remote-control-screen">
      <header className="remote-header">
        <div className="remote-header-left">
          <span className="remote-title">Presenting Remote</span>
          <span
            className={`remote-live-pill ${
              live_badge_label === 'LIVE' ? 'remote-live-pill--live' : 'remote-live-pill--muted'
            }`}
            data-testid="remote-show-state-pill"
          >
            <span className="remote-dot" />
            {live_badge_label}
          </span>
        </div>
        <div className="remote-header-right">
          <span
            className={`remote-out-pill ${is_output_open ? 'remote-out-pill--open' : ''}`}
            data-testid="remote-output-pill"
          >
            <span className="remote-dot" />
            {conn_status === 'connected' ? (is_output_open ? 'Out 1' : 'Control') : 'Offline'}
          </span>
          <button
            type="button"
            className="remote-disconnect-btn"
            data-testid="remote-disconnect-btn"
            onClick={() => clearSession('Disconnected.')}
          >
            <IconLock size={12} stroke={2} />
            <span>Lock</span>
          </button>
        </div>
      </header>

      {notice && (
        <div className="remote-notice" role="status">
          {notice}
        </div>
      )}

      <div className="remote-workspace-grid" data-testid="remote-workspace-grid">
        <div className="remote-monitor-col" data-testid="remote-monitor-col">
          <div className="remote-preview-pair" data-testid="remote-preview-pair">
            <section
              className={`remote-current-card ${
                live_badge_label === 'LIVE' && current_lines.length > 0
                  ? 'remote-current-card--live'
                  : ''
              }`}
              data-testid="remote-current-card"
            >
              <div className="remote-card-meta">
                <span className="remote-card-section">{current_section}</span>
                <span className="remote-card-counter" data-testid="remote-slide-counter">
                  {slide_counter}
                </span>
              </div>
              <div
                className={`remote-stage-box ${
                  show_state !== 'program' || clear_held || cleared.content
                    ? 'remote-stage-box--dimmed'
                    : ''
                }`}
                data-testid="remote-current-lines"
              >
                {show_state === 'black' ? (
                  <span className="remote-stage-placeholder">BLACK SCREEN</span>
                ) : show_state === 'logo' ? (
                  <span className="remote-stage-placeholder">LOGO SCREEN</span>
                ) : current_lines.length > 0 ? (
                  current_lines.map((line, idx) => <div key={idx}>{line}</div>)
                ) : (
                  <span className="remote-stage-placeholder">No live slide</span>
                )}
              </div>
            </section>

            <section className="remote-next-card" data-testid="remote-next-card">
              <div className="remote-next-meta">
                <span className="remote-next-dot" />
                <span>{next_section}</span>
              </div>
              <div className="remote-next-lines" data-testid="remote-next-lines">
                {next_preview && next_preview.lines.length > 0 ? (
                  next_preview.lines.map((line, idx) => (
                    <div key={idx} className="remote-next-line">
                      {line}
                    </div>
                  ))
                ) : (
                  <span className="remote-next-empty">End of deck</span>
                )}
              </div>
            </section>
          </div>

          <div className="remote-transport-group" data-testid="remote-transport-group">
            <section className="remote-transport">
              <button
                type="button"
                className="remote-btn remote-btn--secondary remote-btn--transport"
                data-testid="remote-prev-btn"
                onClick={() => sendCommand({ type: 'prevSlide' })}
              >
                <IconChevronLeft size={22} stroke={2.25} />
                <span>Prev</span>
              </button>
              <button
                type="button"
                className="remote-btn remote-btn--primary remote-btn--transport"
                data-testid="remote-next-btn"
                onClick={() => sendCommand({ type: 'nextSlide' })}
              >
                <span>Next</span>
                <IconChevronRight size={22} stroke={2.25} />
              </button>
            </section>

            <button
              type="button"
              className="remote-btn remote-btn--secondary remote-btn--group"
              data-testid="remote-next-group-btn"
              onClick={() => sendCommand({ type: 'nextGroup' })}
            >
              <span>Next Section</span>
              <IconChevronsRight size={16} stroke={2} />
            </button>
          </div>

          {(deck_sections.length > 0 || deck_arrangement !== null) && (
            <section className="remote-section" data-testid="remote-sections">
              <div className="remote-sections-header">
                <div className="remote-section-label">SECTIONS</div>
                {deck_arrangement && (
                  <button
                    type="button"
                    className="remote-arrange-btn"
                    data-testid="remote-open-arrangement-prompt"
                    aria-label="Customize arrangement"
                    onClick={() => setArrangementOpen(true)}
                  >
                    <IconArrowsSort size={14} stroke={2} />
                    <span>Arrange</span>
                  </button>
                )}
              </div>
              <div className="remote-sections-grid">
                {deck_sections.map((sec, occ_idx) => (
                  <button
                    key={`${sec.index}-${occ_idx}`}
                    type="button"
                    className={`remote-section-btn ${sec.active ? 'remote-section-btn--active' : ''}`}
                    data-testid={`remote-section-${sec.index}`}
                    aria-pressed={sec.active}
                    onClick={() => sendCommand({ type: 'jumpToSection', index: sec.index })}
                  >
                    <span
                      className="remote-section-dot"
                      style={{ backgroundColor: sec.colorCss }}
                      aria-hidden="true"
                    />
                    <span className="remote-section-btn-label">{sec.label}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {active_tab && (
          <RemoteTabBar
            tabs={['control', 'service', 'song', 'bible']}
            active={active_tab}
            onSelect={setTab}
          />
        )}

        {show_controls && (
          <div className="remote-controls-col" data-testid="remote-controls-col">
            <section className="remote-section remote-rail-group">
              <div className="remote-section-label remote-rail-hide-label">SHOW STATE</div>
              <div className="remote-state-grid" data-testid="remote-show-states">
                {SHOW_STATE_OPTIONS.map((item) => {
                  const is_active =
                    item.id === 'clear'
                      ? clear_held || show_state === 'clear'
                      : show_state === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`remote-state-btn ${is_active ? 'remote-state-btn--active' : ''}`}
                      data-testid={`remote-state-${item.id}`}
                      aria-label={item.label}
                      title={item.label}
                      aria-pressed={is_active}
                      onClick={() => sendCommand({ type: 'setShowState', showState: item.id })}
                    >
                      {item.icon}
                      <span className="remote-symbol-text">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="remote-rail-divider" aria-hidden="true" />

            <section
              className="remote-section remote-rail-group"
              data-testid="remote-active-layers"
            >
              <div className="remote-section-header">
                <div className="remote-section-label remote-rail-hide-label">ACTIVE LAYERS</div>
                <span
                  className="remote-active-count"
                  data-has-active={String(active_layer_count > 0)}
                  data-testid="remote-active-layers-count"
                >
                  {active_layer_count} active
                </span>
              </div>
              <div className="remote-clear-row">
                {active_layers.map((layer) => (
                  <button
                    key={layer.id}
                    type="button"
                    className="remote-clear-btn"
                    data-testid={`remote-clear-${layer.id}`}
                    data-active={String(layer.active)}
                    aria-label={`Clear ${layer.label}`}
                    title={`Clear ${layer.label}`}
                    onClick={() => sendCommand({ type: 'clearLayer', layer: layer.id })}
                  >
                    {layer.icon}
                    <span className="remote-clear-label remote-symbol-text">{layer.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  className="remote-clear-btn remote-clear-btn--danger"
                  data-testid="remote-clear-all"
                  aria-label="Clear All Layers"
                  title="Clear All Layers"
                  onClick={() => sendCommand({ type: 'clearAll' })}
                >
                  <IconX size={18} stroke={2.25} />
                  <span className="remote-clear-label remote-symbol-text">All</span>
                </button>
              </div>
            </section>

            <div className="remote-rail-divider" aria-hidden="true" />

            <CountdownSection timers={output_state?.timers ?? []} sendCommand={sendCommand} />
          </div>
        )}

        {is_wide && (
          <div className="remote-service-col" data-testid="remote-service-col">
            <ServicePanel service={service} sendCommand={sendCommand} onOpenPrompt={setPrompt} />
          </div>
        )}

        {active_tab && active_tab !== 'control' && (
          <div className="remote-deck" data-testid="remote-deck">
            {active_tab === 'service' && (
              <ServicePanel service={service} sendCommand={sendCommand} />
            )}
            {active_tab === 'song' && (
              <SongPanel service={service} sendQuery={sendQuery} sendCommand={sendCommand} />
            )}
            {active_tab === 'bible' && (
              <BiblePanel service={service} sendQuery={sendQuery} sendCommand={sendCommand} />
            )}
          </div>
        )}
      </div>

      {open_prompt === 'song' && (
        <RemotePrompt title="Add Song" onClose={closePrompt}>
          <SongPanel
            service={service}
            sendQuery={sendQuery}
            sendCommand={sendCommand}
            onAdded={closePrompt}
          />
        </RemotePrompt>
      )}
      {open_prompt === 'bible' && (
        <RemotePrompt title="Add Bible Passage" onClose={closePrompt}>
          <BiblePanel
            service={service}
            sendQuery={sendQuery}
            sendCommand={sendCommand}
            onAdded={closePrompt}
          />
        </RemotePrompt>
      )}
      {arrangement_open && deck_arrangement && (
        <RemotePrompt title="Customize Arrangement" onClose={closeArrangement}>
          <ArrangementPanel arrangement={deck_arrangement} sendCommand={sendCommand} />
        </RemotePrompt>
      )}
    </main>
  );
}

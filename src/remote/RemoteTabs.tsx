/**
 * remote/RemoteTabs -- M19 phone remote tab bar plus Service, Song, Bible, and Countdown panels.
 * Layer: remote  Rank: 1  (imports shared/types, remote-model, react, @tabler/icons-react only)
 * Invariant: Panels only read via `sendQuery` and write via typed RemoteCommands; Control owns every change.
 */
import IconChevronDown from '@tabler/icons-react/icons/IconChevronDown';
import IconChevronUp from '@tabler/icons-react/icons/IconChevronUp';
import IconPlayerPause from '@tabler/icons-react/icons/IconPlayerPause';
import IconPlayerPlay from '@tabler/icons-react/icons/IconPlayerPlay';
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import IconRotate from '@tabler/icons-react/icons/IconRotate';
import IconSearch from '@tabler/icons-react/icons/IconSearch';
import IconX from '@tabler/icons-react/icons/IconX';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type {
  BibleLookupResult,
  BibleTranslationInfo,
  OutputDeckArrangement,
  RemoteCommand,
  RemoteQuery,
  RemoteQueryData,
  RemoteServiceSnapshot,
  RemoteSongHit,
  ServiceItemKind,
  TimerState
} from '../shared/types';
import {
  computeCountdownRemainingMs,
  formatCountdownText,
  formatInsertSlotLabel,
  listRemoteCountdowns,
  reorderRemoteList
} from './remote-model';
import type { RemoteTab } from './remote-model';

export type SendRemoteQuery = (query: RemoteQuery) => Promise<RemoteQueryData>;
export type SendRemoteCommand = (command: RemoteCommand) => void;
export type RemotePromptKind = 'song' | 'bible';

const TAB_LABELS: Record<RemoteTab, string> = {
  control: 'Control',
  service: 'Service',
  song: 'Song',
  bible: 'Bible'
};

const KIND_LABELS: Record<ServiceItemKind, string> = {
  song: 'Song',
  presentation: 'Deck',
  verse: 'Bible',
  media: 'Media',
  audio: 'Audio',
  countdown: 'Timer',
  note: 'Note'
};

/**
 * Track the latest async request so stale replies (an older search finishing last) are dropped.
 * Returns a function that wraps a promise and resolves only for the newest call.
 */
function useLatestRequest(): <T>(promise: Promise<T>) => Promise<T | null> {
  const counter_ref = useRef(0);
  return async <T,>(promise: Promise<T>): Promise<T | null> => {
    counter_ref.current += 1;
    const ticket = counter_ref.current;
    try {
      const value = await promise;
      return ticket === counter_ref.current ? value : null;
    } catch (err) {
      if (ticket === counter_ref.current) {
        throw err;
      }
      return null;
    }
  };
}

/**
 * Accessible tab bar for the remote deck (`role="tablist"`).
 */
export function RemoteTabBar(props: {
  tabs: readonly RemoteTab[];
  active: RemoteTab;
  onSelect: (tab: RemoteTab) => void;
}) {
  return (
    <div
      className="remote-tabbar"
      role="tablist"
      aria-label="Remote panels"
      data-testid="remote-tabbar"
    >
      {props.tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          id={`remote-tab-${tab}`}
          aria-selected={props.active === tab}
          className={`remote-tab ${props.active === tab ? 'remote-tab--active' : ''}`}
          data-testid={`remote-tab-${tab}`}
          onClick={() => props.onSelect(tab)}
        >
          {TAB_LABELS[tab]}
        </button>
      ))}
    </div>
  );
}

/**
 * Service plan list; tapping a row sends it live on slide 1. With `onOpenPrompt` (tablet / desktop column)
 * the header shows `+ Song` / `+ Bible` buttons that open the add prompts instead of tabs.
 */
export function ServicePanel(props: {
  service: RemoteServiceSnapshot | null;
  sendCommand: SendRemoteCommand;
  onOpenPrompt?: (kind: RemotePromptKind) => void;
}) {
  const items = props.service?.items ?? [];
  const { onOpenPrompt } = props;
  return (
    <section
      className="remote-deck-panel remote-service-panel"
      {...(onOpenPrompt ? {} : { role: 'tabpanel', 'aria-labelledby': 'remote-tab-service' })}
    >
      <div className="remote-deck-header">
        <span className="remote-section-label">SERVICE PLAN</span>
        <span className="remote-deck-title" data-testid="remote-service-name">
          {props.service?.playlistName ?? 'No service plan'}
        </span>
      </div>
      {onOpenPrompt && (
        <div className="remote-service-actions">
          <button
            type="button"
            className="remote-btn remote-btn--secondary remote-btn--add"
            data-testid="remote-open-song-prompt"
            onClick={() => onOpenPrompt('song')}
          >
            <IconPlus size={16} stroke={2.25} />
            <span>Song</span>
          </button>
          <button
            type="button"
            className="remote-btn remote-btn--secondary remote-btn--add"
            data-testid="remote-open-bible-prompt"
            onClick={() => onOpenPrompt('bible')}
          >
            <IconPlus size={16} stroke={2.25} />
            <span>Bible</span>
          </button>
        </div>
      )}
      {items.length === 0 ? (
        <p className="remote-empty">Add a song or Bible passage to start a service plan.</p>
      ) : (
        <ol className="remote-list">
          {items.map((item, idx) => {
            const is_live = item.id === props.service?.activeItemId;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`remote-list-row ${is_live ? 'remote-list-row--live' : ''}`}
                  data-testid={`remote-service-item-${item.id}`}
                  data-live={String(is_live)}
                  aria-current={is_live ? 'true' : undefined}
                  onClick={() => props.sendCommand({ type: 'triggerServiceItem', itemId: item.id })}
                >
                  <span className="remote-list-index">{String(idx + 1).padStart(2, '0')}</span>
                  <span className="remote-list-text">
                    <span className="remote-list-title">{item.title}</span>
                    {item.subtitle && <span className="remote-list-sub">{item.subtitle}</span>}
                  </span>
                  <span className="remote-kind-badge">
                    {is_live ? 'LIVE' : KIND_LABELS[item.kind]}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/**
 * Song search with `+ Add` per hit; adds land at the slot shown in the header.
 */
export function SongPanel(props: {
  service: RemoteServiceSnapshot | null;
  sendQuery: SendRemoteQuery;
  sendCommand: SendRemoteCommand;
  /** Prompt mode: no tab chrome, and called after an add so the prompt can close. */
  onAdded?: () => void;
}) {
  const { sendQuery } = props;
  const [text, setText] = useState('');
  const [hits, setHits] = useState<RemoteSongHit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const latest = useLatestRequest();
  const latest_ref = useRef(latest);
  latest_ref.current = latest;

  const runSearch = (query_text: string): void => {
    setError(null);
    void latest_ref
      .current(sendQuery({ kind: 'searchSongs', text: query_text }))
      .then((data) => {
        if (data && data.kind === 'searchSongs') {
          setHits(data.songs);
        }
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Search failed'));
  };
  const run_search_ref = useRef(runSearch);
  run_search_ref.current = runSearch;

  useEffect(() => {
    run_search_ref.current('');
  }, [sendQuery]);

  const handleSubmit = (event: FormEvent): void => {
    event.preventDefault();
    runSearch(text);
  };

  return (
    <section
      className={props.onAdded ? 'remote-prompt-body' : 'remote-deck-panel'}
      {...(props.onAdded ? {} : { role: 'tabpanel', 'aria-labelledby': 'remote-tab-song' })}
    >
      <div className="remote-deck-header">
        <span className="remote-section-label">ADD SONG</span>
        <span className="remote-slot-pill" data-testid="remote-insert-slot">
          {formatInsertSlotLabel(props.service)}
        </span>
      </div>
      <form className="remote-search-row" onSubmit={handleSubmit}>
        <input
          className="remote-input"
          data-testid="remote-song-search"
          type="search"
          placeholder="Search title or author"
          aria-label="Search songs"
          maxLength={80}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          type="submit"
          className="remote-btn remote-btn--secondary remote-btn--icon"
          data-testid="remote-song-search-btn"
          aria-label="Search"
        >
          <IconSearch size={18} stroke={2} />
        </button>
      </form>
      {error && (
        <p className="remote-inline-error" role="alert">
          {error}
        </p>
      )}
      {added && (
        <p className="remote-inline-ok" role="status">
          Sent: {added}
        </p>
      )}
      <ul className="remote-list">
        {hits.map((hit) => (
          <li key={hit.slug} className="remote-list-row remote-list-row--static">
            <span className="remote-list-text">
              <span className="remote-list-title">{hit.title}</span>
              {(hit.author || hit.key) && (
                <span className="remote-list-sub">
                  {[hit.author, hit.key ? `Key ${hit.key}` : ''].filter(Boolean).join(' · ')}
                </span>
              )}
            </span>
            <button
              type="button"
              className="remote-btn remote-btn--primary remote-btn--add"
              data-testid={`remote-song-add-${hit.slug}`}
              aria-label={`Add ${hit.title}`}
              onClick={() => {
                props.sendCommand({ type: 'addSong', slug: hit.slug });
                setAdded(hit.title);
                props.onAdded?.();
              }}
            >
              <IconPlus size={16} stroke={2.25} />
              <span>Add</span>
            </button>
          </li>
        ))}
        {hits.length === 0 && !error && <li className="remote-empty">No songs found.</li>}
      </ul>
    </section>
  );
}

/**
 * Bible passage lookup: reference + translation -> preview -> add the range as one item.
 */
export function BiblePanel(props: {
  service: RemoteServiceSnapshot | null;
  sendQuery: SendRemoteQuery;
  sendCommand: SendRemoteCommand;
  /** Prompt mode: no tab chrome, and called after an add so the prompt can close. */
  onAdded?: () => void;
}) {
  const { sendQuery } = props;
  const [translations, setTranslations] = useState<BibleTranslationInfo[]>([]);
  const [translation_id, setTranslationId] = useState('');
  const [reference, setReference] = useState('');
  const [preview, setPreview] = useState<BibleLookupResult | null>(null);
  const [preview_key, setPreviewKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const latest = useLatestRequest();

  useEffect(() => {
    let active = true;
    sendQuery({ kind: 'listTranslations' })
      .then((data) => {
        if (active && data.kind === 'listTranslations') {
          setTranslations(data.translations);
          setTranslationId((current) => current || data.translations[0]?.id || '');
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Could not load translations');
        }
      });
    return () => {
      active = false;
    };
  }, [sendQuery]);

  const trimmed_ref = reference.trim();
  const current_key = `${translation_id}|${trimmed_ref}`;
  const can_add = Boolean(preview) && preview_key === current_key;

  const handlePreview = (event: FormEvent): void => {
    event.preventDefault();
    if (!translation_id || !trimmed_ref) {
      return;
    }
    setError(null);
    setAdded(null);
    const key = current_key;
    void latest(
      sendQuery({ kind: 'lookupPassage', translationId: translation_id, reference: trimmed_ref })
    )
      .then((data) => {
        if (data && data.kind === 'lookupPassage') {
          setPreview(data.result);
          setPreviewKey(key);
        }
      })
      .catch((err: unknown) => {
        setPreview(null);
        setPreviewKey(null);
        setError(err instanceof Error ? err.message : 'Reference not found');
      });
  };

  return (
    <section
      className={props.onAdded ? 'remote-prompt-body' : 'remote-deck-panel'}
      {...(props.onAdded ? {} : { role: 'tabpanel', 'aria-labelledby': 'remote-tab-bible' })}
    >
      <div className="remote-deck-header">
        <span className="remote-section-label">ADD BIBLE PASSAGE</span>
        <span className="remote-slot-pill" data-testid="remote-insert-slot">
          {formatInsertSlotLabel(props.service)}
        </span>
      </div>
      <form className="remote-search-row" onSubmit={handlePreview}>
        <input
          className="remote-input"
          data-testid="remote-bible-ref"
          type="text"
          placeholder="John 3:16-18"
          aria-label="Bible reference"
          maxLength={80}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
        <select
          className="remote-input remote-select"
          data-testid="remote-bible-translation"
          aria-label="Translation"
          value={translation_id}
          onChange={(e) => setTranslationId(e.target.value)}
        >
          {translations.map((item) => (
            <option key={item.id} value={item.id}>
              {item.abbreviation}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="remote-btn remote-btn--secondary"
          data-testid="remote-bible-preview-btn"
          disabled={!translation_id || !trimmed_ref}
        >
          Preview
        </button>
      </form>
      {error && (
        <p className="remote-inline-error" role="alert" data-testid="remote-bible-error">
          {error}
        </p>
      )}
      {preview && (
        <div className="remote-verse-preview" data-testid="remote-bible-preview">
          <div className="remote-verse-ref">
            {preview.reference.normalizedRef} · {preview.translationAbbreviation}
          </div>
          {preview.verses.map((verse) => (
            <p key={`${verse.chapter}:${verse.verse}`} className="remote-verse-line">
              <sup>{verse.verse}</sup> {verse.text}
            </p>
          ))}
        </div>
      )}
      {added && (
        <p className="remote-inline-ok" role="status">
          Sent: {added}
        </p>
      )}
      <button
        type="button"
        className="remote-btn remote-btn--primary remote-btn--full"
        data-testid="remote-bible-add-btn"
        disabled={!can_add}
        onClick={() => {
          if (!can_add || !preview) {
            return;
          }
          props.sendCommand({
            type: 'addPassage',
            translationId: translation_id,
            reference: trimmed_ref
          });
          setAdded(`${preview.reference.normalizedRef} ${preview.translationAbbreviation}`);
          props.onAdded?.();
        }}
      >
        <IconPlus size={16} stroke={2.25} />
        <span>Add to Service</span>
      </button>
    </section>
  );
}

/**
 * Countdown rows (start/pause + reset) computed locally from OutputState.timers; ticks only while one runs.
 */
export function CountdownSection(props: {
  timers: readonly TimerState[];
  sendCommand: SendRemoteCommand;
}) {
  const countdowns = listRemoteCountdowns(props.timers);
  const any_running = countdowns.some((timer) => timer.status === 'running');
  const [now_ms, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!any_running) {
      return;
    }
    setNowMs(Date.now());
    const handle = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(handle);
  }, [any_running]);

  if (countdowns.length === 0) {
    return null;
  }

  return (
    <section className="remote-section remote-rail-group" data-testid="remote-countdowns">
      <div className="remote-section-label remote-rail-hide-label">COUNTDOWN</div>
      {countdowns.map((timer) => {
        const is_running = timer.status === 'running';
        return (
          <div
            key={timer.id}
            className="remote-countdown-row"
            data-testid={`remote-countdown-${timer.id}`}
            data-status={timer.status}
          >
            <span className="remote-countdown-label remote-symbol-text">
              {timer.label ?? 'Countdown'}
            </span>
            <span
              className={`remote-countdown-time ${is_running ? 'remote-countdown-time--running' : ''}`}
            >
              {formatCountdownText(computeCountdownRemainingMs(timer, now_ms))}
            </span>
            <div className="remote-countdown-actions">
              <button
                type="button"
                className={`remote-clear-btn ${is_running ? 'remote-clear-btn--running' : ''}`}
                data-testid={`remote-countdown-toggle-${timer.id}`}
                aria-label={is_running ? 'Pause countdown' : 'Start countdown'}
                title={is_running ? 'Pause countdown' : 'Start countdown'}
                onClick={() => props.sendCommand({ type: 'timerStartPause', timerId: timer.id })}
              >
                {is_running ? (
                  <IconPlayerPause size={18} stroke={2} />
                ) : (
                  <IconPlayerPlay size={18} stroke={2} />
                )}
              </button>
              <button
                type="button"
                className="remote-clear-btn"
                data-testid={`remote-countdown-reset-${timer.id}`}
                aria-label="Reset countdown"
                title="Reset countdown"
                onClick={() => props.sendCommand({ type: 'timerReset', timerId: timer.id })}
              >
                <IconRotate size={18} stroke={2} />
              </button>
            </div>
          </div>
        );
      })}
    </section>
  );
}

/**
 * Visual song arrangement editor inside RemotePrompt (mirrors desktop M11 ArrangementEditor).
 * Supports reorder (buttons + drag), remove, add/repeat canonical sections, and Reset Order.
 */
export function ArrangementPanel(props: {
  arrangement: OutputDeckArrangement;
  sendCommand: SendRemoteCommand;
}) {
  const { arrangement, sendCommand } = props;
  const read_only = Boolean(arrangement.readOnly);
  const server_order_key = arrangement.order.join('\u0000');

  const [order, setOrder] = useState<string[]>(() => [...arrangement.order]);
  const [has_custom, setHasCustom] = useState<boolean>(arrangement.hasCustomArrangement);
  const [drag_index, setDragIndex] = useState<number | null>(null);

  useEffect(() => {
    setOrder([...arrangement.order]);
    setHasCustom(arrangement.hasCustomArrangement);
  }, [arrangement.songSlug, arrangement.hasCustomArrangement, server_order_key]);

  const colorForLabel = (label: string): string => {
    const match = arrangement.availableSections.find(
      (sec) => sec.label.toLowerCase() === label.toLowerCase()
    );
    return match?.colorCss ?? 'var(--section-other)';
  };

  const commitOrder = (next_order: string[]): void => {
    if (read_only || next_order.length === 0) {
      return;
    }
    setOrder(next_order);
    setHasCustom(true);
    sendCommand({
      type: 'setSongArrangement',
      slug: arrangement.songSlug,
      arrangement: next_order
    });
  };

  const handleMove = (index: number, delta: -1 | 1): void => {
    const target_index = index + delta;
    if (target_index < 0 || target_index >= order.length) {
      return;
    }
    commitOrder(reorderRemoteList(order, index, target_index));
  };

  const handleRemove = (index: number): void => {
    if (read_only || order.length <= 1) {
      return;
    }
    commitOrder(order.filter((_item, idx) => idx !== index));
  };

  const handleAppend = (label: string): void => {
    commitOrder([...order, label]);
  };

  const handleReset = (): void => {
    if (read_only) {
      return;
    }
    setOrder(arrangement.availableSections.map((sec) => sec.label));
    setHasCustom(false);
    sendCommand({
      type: 'setSongArrangement',
      slug: arrangement.songSlug,
      arrangement: null
    });
  };

  return (
    <section className="remote-prompt-body remote-arrangement-panel" data-testid="remote-arrangement-panel">
      <div className="remote-arrangement-meta">
        <span className="remote-arrangement-song-title">{arrangement.songTitle}</span>
        {has_custom && (
          <button
            type="button"
            className="remote-arrangement-reset-btn"
            data-testid="remote-arrangement-reset"
            disabled={read_only}
            onClick={handleReset}
          >
            Reset Order
          </button>
        )}
      </div>

      {read_only && (
        <p className="remote-inline-error" role="status">
          Library is read-only on Control. Arrangement cannot be modified.
        </p>
      )}

      <div className="remote-arrangement-chips" data-testid="remote-arrangement-chips">
        {order.map((label, idx) => (
          <div
            key={`${label}-${idx}`}
            className="remote-arrangement-chip"
            data-testid={`remote-arrangement-chip-${idx}`}
            draggable={!read_only}
            onDragStart={(event) => {
              setDragIndex(idx);
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', String(idx));
            }}
            onDragOver={(event) => {
              if (drag_index !== null) {
                event.preventDefault();
              }
            }}
            onDrop={(event) => {
              event.preventDefault();
              if (drag_index !== null && drag_index !== idx) {
                commitOrder(reorderRemoteList(order, drag_index, idx));
              }
              setDragIndex(null);
            }}
            onDragEnd={() => setDragIndex(null)}
          >
            <span
              className="remote-section-dot"
              style={{ backgroundColor: colorForLabel(label) }}
              aria-hidden="true"
            />
            <span className="remote-arrangement-chip-label">{label}</span>
            <div className="remote-arrangement-chip-actions">
              <button
                type="button"
                className="remote-arrangement-icon-btn"
                data-testid={`remote-arrangement-up-${idx}`}
                aria-label={`Move ${label} up`}
                disabled={read_only || idx === 0}
                onClick={() => handleMove(idx, -1)}
              >
                <IconChevronUp size={16} stroke={2} />
              </button>
              <button
                type="button"
                className="remote-arrangement-icon-btn"
                data-testid={`remote-arrangement-down-${idx}`}
                aria-label={`Move ${label} down`}
                disabled={read_only || idx === order.length - 1}
                onClick={() => handleMove(idx, 1)}
              >
                <IconChevronDown size={16} stroke={2} />
              </button>
              <button
                type="button"
                className="remote-arrangement-icon-btn remote-arrangement-icon-btn--remove"
                data-testid={`remote-arrangement-remove-${idx}`}
                aria-label={`Remove ${label} from arrangement`}
                disabled={read_only || order.length <= 1}
                onClick={() => handleRemove(idx)}
              >
                <IconX size={16} stroke={2} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="remote-arrangement-add-section">
        <div className="remote-section-label">ADD SECTION</div>
        <div
          className="remote-arrangement-add-row"
          data-testid="remote-arrangement-add-row"
          aria-label="Add section to arrangement"
        >
          {arrangement.availableSections.map((section) => (
            <button
              key={section.label}
              type="button"
              className="remote-arrangement-add-btn"
              data-testid={`remote-arrangement-add-${section.label}`}
              disabled={read_only}
              onClick={() => handleAppend(section.label)}
            >
              <span
                className="remote-section-dot"
                style={{ backgroundColor: section.colorCss }}
                aria-hidden="true"
              />
              <span>{`+ ${section.label}`}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Modal add prompt (tablet / desktop): backdrop click, the close button, or Escape closes it.
 * Side effect: listens for `keydown` on `window` while open.
 */
export function RemotePrompt(props: { title: string; onClose: () => void; children: ReactNode }) {
  const { onClose } = props;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="remote-prompt-backdrop" data-testid="remote-prompt-backdrop" onClick={onClose}>
      <div
        className="remote-prompt"
        role="dialog"
        aria-modal="true"
        aria-labelledby="remote-prompt-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="remote-prompt-header">
          <h2 id="remote-prompt-title" className="remote-prompt-title">
            {props.title}
          </h2>
          <button
            type="button"
            className="remote-prompt-close"
            data-testid="remote-prompt-close"
            aria-label="Close"
            onClick={onClose}
          >
            <IconX size={18} stroke={2} />
          </button>
        </div>
        {props.children}
      </div>
    </div>
  );
}

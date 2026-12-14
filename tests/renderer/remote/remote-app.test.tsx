/**
 * tests/renderer/remote/remote-app -- Component tests for the M19 phone remote tabs (Control | Service | Song | Bible).
 * Layer: tests/renderer  Rank: test  (renders src/remote/App with a fake WebSocket in jsdom + RTL)
 * Invariant: Monitor + Prev/Next + Sections stay visible on every tab; every action sends a typed command or query.
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialOutputState } from '../../../src/shared/types';
import type {
  OutputDeckArrangement,
  OutputState,
  RemoteServiceSnapshot,
  RemoteWsClientMessage,
  RemoteWsServerMessage
} from '../../../src/shared/types';
import { RemoteApp } from '../../../src/remote/App';

class FakeWebSocket {
  static OPEN = 1;
  static instances: FakeWebSocket[] = [];
  readonly OPEN = 1;
  readyState = 0;
  sent: RemoteWsClientMessage[] = [];
  private listeners: Record<string, Array<(event: unknown) => void>> = {};

  constructor(public url: string) {
    FakeWebSocket.instances.push(this);
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    (this.listeners[type] ??= []).push(listener);
  }

  send(raw: string): void {
    this.sent.push(JSON.parse(raw) as RemoteWsClientMessage);
  }

  close(): void {
    this.readyState = 3;
  }

  open(): void {
    this.readyState = 1;
    this.listeners.open?.forEach((listener) => listener({}));
  }

  receive(message: RemoteWsServerMessage): void {
    this.listeners.message?.forEach((listener) => listener({ data: JSON.stringify(message) }));
  }
}

const SERVICE: RemoteServiceSnapshot = {
  playlistName: 'Sunday Service',
  items: [
    { id: 'a', kind: 'song', title: 'Way Maker', subtitle: 'Key E · 6 slides' },
    { id: 'b', kind: 'verse', title: 'John 3:16', subtitle: 'KJV · 1 verse' },
    { id: 'c', kind: 'note', title: 'Offering' }
  ],
  activeItemId: 'b',
  insertIndex: 2
};

function makeOutputState(overrides?: Partial<OutputState>): OutputState {
  const base = createInitialOutputState();
  return {
    ...base,
    content: { id: 's1', lines: ['Amazing grace how sweet the sound'], sectionLabel: 'Verse 1' },
    deckSections: [{ index: 0, label: 'Verse 1', type: 'verse', colorCss: '#4f8', active: true }],
    timers: [
      {
        id: 'timer-countdown',
        label: 'Pre-Service',
        kind: 'countdown',
        status: 'idle',
        durationMs: 300_000,
        showOnOutput: false,
        showOnStage: true
      }
    ],
    ...overrides
  } as OutputState;
}

const SAMPLE_ARRANGEMENT: OutputDeckArrangement = {
  songSlug: 'amazing-grace',
  songTitle: 'Amazing Grace',
  availableSections: [
    { label: 'Verse 1', type: 'verse', colorCss: 'var(--section-verse)' },
    { label: 'Chorus', type: 'chorus', colorCss: 'var(--section-chorus)' }
  ],
  order: ['Verse 1', 'Chorus'],
  hasCustomArrangement: false
};

async function connectPhone(output_overrides?: Partial<OutputState>): Promise<FakeWebSocket> {
  render(<RemoteApp />);
  await waitFor(() => expect(FakeWebSocket.instances.length).toBeGreaterThan(0));
  const ws = FakeWebSocket.instances[FakeWebSocket.instances.length - 1];
  act(() => {
    ws.open();
    ws.receive({ type: 'state', outputState: makeOutputState(output_overrides) });
    ws.receive({ type: 'service', service: SERVICE });
  });
  return ws;
}

function lastQuery(ws: FakeWebSocket): Extract<RemoteWsClientMessage, { type: 'query' }> {
  const queries = ws.sent.filter(
    (msg): msg is Extract<RemoteWsClientMessage, { type: 'query' }> => msg.type === 'query'
  );
  return queries[queries.length - 1];
}

describe('remote/App tabs (M19)', () => {
  beforeEach(() => {
    FakeWebSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeWebSocket);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ pinLength: 6 }) }))
    );
    window.sessionStorage.setItem('presenting_remote_token', 'token-123');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.sessionStorage.clear();
  });

  it('defaults_to_Control_tab_and_keeps_transport_and_sections_on_every_tab', async () => {
    await connectPhone();
    const user = userEvent.setup();

    expect(screen.getByRole('tab', { name: 'Control' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('remote-show-states')).toBeVisible();

    for (const tab_name of ['Service', 'Song', 'Bible']) {
      await user.click(screen.getByRole('tab', { name: tab_name }));
      expect(screen.getByTestId('remote-prev-btn')).toBeVisible();
      expect(screen.getByTestId('remote-next-btn')).toBeVisible();
      expect(screen.getByTestId('remote-sections')).toBeVisible();
      expect(screen.queryByTestId('remote-show-states')).toBeNull();
    }
  });

  it('lists_the_service_plan_marks_live_and_triggers_on_tap', async () => {
    const ws = await connectPhone();
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: 'Service' }));

    expect(screen.getByTestId('remote-service-name')).toHaveTextContent('Sunday Service');
    expect(screen.getByTestId('remote-service-item-b')).toHaveAttribute('data-live', 'true');
    await user.click(screen.getByTestId('remote-service-item-c'));
    expect(ws.sent).toContainEqual({
      type: 'command',
      command: { type: 'triggerServiceItem', itemId: 'c' }
    });
  });

  it('searches_songs_and_adds_one_after_the_live_item', async () => {
    const ws = await connectPhone();
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: 'Song' }));

    expect(screen.getByTestId('remote-insert-slot')).toHaveTextContent('AFTER 02');
    await user.type(screen.getByTestId('remote-song-search'), 'grace');
    await user.click(screen.getByTestId('remote-song-search-btn'));
    const query = lastQuery(ws);
    expect(query.query).toEqual({ kind: 'searchSongs', text: 'grace' });

    await act(async () => {
      ws.receive({
        type: 'queryResult',
        id: query.id,
        ok: true,
        data: { kind: 'searchSongs', songs: [{ slug: 'amazing-grace', title: 'Amazing Grace' }] }
      });
    });
    await user.click(screen.getByTestId('remote-song-add-amazing-grace'));
    expect(ws.sent).toContainEqual({
      type: 'command',
      command: { type: 'addSong', slug: 'amazing-grace' }
    });
  });

  it('previews_a_passage_then_adds_it_and_shows_lookup_errors', async () => {
    const ws = await connectPhone();
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: 'Bible' }));

    const translations_query = lastQuery(ws);
    expect(translations_query.query).toEqual({ kind: 'listTranslations' });
    await act(async () => {
      ws.receive({
        type: 'queryResult',
        id: translations_query.id,
        ok: true,
        data: {
          kind: 'listTranslations',
          translations: [
            { id: 'kjv', name: 'King James Version', abbreviation: 'KJV', language: 'en', bookCount: 66 }
          ]
        }
      });
    });

    await user.type(screen.getByTestId('remote-bible-ref'), 'Nope 9:9');
    await user.click(screen.getByTestId('remote-bible-preview-btn'));
    const bad_query = lastQuery(ws);
    await act(async () => {
      ws.receive({ type: 'queryResult', id: bad_query.id, ok: false, error: 'Bible reference not recognized' });
    });
    expect(screen.getByTestId('remote-bible-error')).toHaveTextContent('not recognized');
    expect(screen.getByTestId('remote-bible-add-btn')).toBeDisabled();

    await user.clear(screen.getByTestId('remote-bible-ref'));
    await user.type(screen.getByTestId('remote-bible-ref'), 'John 3:16');
    await user.click(screen.getByTestId('remote-bible-preview-btn'));
    const good_query = lastQuery(ws);
    expect(good_query.query).toEqual({ kind: 'lookupPassage', translationId: 'kjv', reference: 'John 3:16' });
    await act(async () => {
      ws.receive({
        type: 'queryResult',
        id: good_query.id,
        ok: true,
        data: {
          kind: 'lookupPassage',
          result: {
            translationId: 'kjv',
            translationAbbreviation: 'KJV',
            reference: {
              bookId: 43,
              bookName: 'John',
              chapter: 3,
              verseStart: 16,
              wholeChapter: false,
              normalizedRef: 'John 3:16'
            },
            verses: [
              { bookId: 43, bookName: 'John', chapter: 3, verse: 16, text: 'For God so loved the world' }
            ]
          }
        }
      });
    });
    expect(screen.getByTestId('remote-bible-preview')).toHaveTextContent('For God so loved the world');
    await user.click(screen.getByTestId('remote-bible-add-btn'));
    expect(ws.sent).toContainEqual({
      type: 'command',
      command: { type: 'addPassage', translationId: 'kjv', reference: 'John 3:16' }
    });
  });

  it('shows_countdown_in_Control_tab_and_sends_start_pause_and_reset', async () => {
    const ws = await connectPhone();
    const user = userEvent.setup();

    expect(screen.getByTestId('remote-countdown-timer-countdown')).toHaveTextContent('05:00');
    await user.click(screen.getByTestId('remote-countdown-toggle-timer-countdown'));
    await user.click(screen.getByTestId('remote-countdown-reset-timer-countdown'));
    expect(ws.sent).toContainEqual({
      type: 'command',
      command: { type: 'timerStartPause', timerId: 'timer-countdown' }
    });
    expect(ws.sent).toContainEqual({
      type: 'command',
      command: { type: 'timerReset', timerId: 'timer-countdown' }
    });
  });

  it('hides_arrange_button_when_no_song_arrangement_is_active', async () => {
    await connectPhone();
    expect(screen.queryByTestId('remote-open-arrangement-prompt')).toBeNull();
  });

  it('opens_arrangement_prompt_from_sections_and_supports_add_reorder_remove_and_reset', async () => {
    const ws = await connectPhone({ deckArrangement: SAMPLE_ARRANGEMENT });
    const user = userEvent.setup();

    await user.click(screen.getByTestId('remote-open-arrangement-prompt'));
    expect(screen.getByRole('dialog', { name: 'Customize Arrangement' })).toBeVisible();
    expect(screen.queryByTestId('remote-arrangement-reset')).toBeNull();
    expect(screen.getByTestId('remote-arrangement-chip-0')).toHaveTextContent('Verse 1');
    expect(screen.getByTestId('remote-arrangement-chip-1')).toHaveTextContent('Chorus');

    // Append Chorus -> custom order with Reset Order visible.
    await user.click(screen.getByTestId('remote-arrangement-add-Chorus'));
    expect(ws.sent[ws.sent.length - 1]).toEqual({
      type: 'command',
      command: {
        type: 'setSongArrangement',
        slug: 'amazing-grace',
        arrangement: ['Verse 1', 'Chorus', 'Chorus']
      }
    });
    expect(screen.getByTestId('remote-arrangement-reset')).toBeVisible();

    // Move chip 1 (Chorus) up to position 0.
    await user.click(screen.getByTestId('remote-arrangement-up-1'));
    expect(ws.sent[ws.sent.length - 1]).toEqual({
      type: 'command',
      command: {
        type: 'setSongArrangement',
        slug: 'amazing-grace',
        arrangement: ['Chorus', 'Verse 1', 'Chorus']
      }
    });

    // Move chip 0 back down to position 1.
    await user.click(screen.getByTestId('remote-arrangement-down-0'));
    expect(ws.sent[ws.sent.length - 1]).toEqual({
      type: 'command',
      command: {
        type: 'setSongArrangement',
        slug: 'amazing-grace',
        arrangement: ['Verse 1', 'Chorus', 'Chorus']
      }
    });

    // Remove chips down to 1 -> last remaining chip cannot be removed.
    await user.click(screen.getByTestId('remote-arrangement-remove-2'));
    await user.click(screen.getByTestId('remote-arrangement-remove-1'));
    expect(ws.sent[ws.sent.length - 1]).toEqual({
      type: 'command',
      command: {
        type: 'setSongArrangement',
        slug: 'amazing-grace',
        arrangement: ['Verse 1']
      }
    });
    expect(screen.getByTestId('remote-arrangement-remove-0')).toBeDisabled();

    // Reset Order sends null arrangement.
    await user.click(screen.getByTestId('remote-arrangement-reset'));
    expect(ws.sent[ws.sent.length - 1]).toEqual({
      type: 'command',
      command: {
        type: 'setSongArrangement',
        slug: 'amazing-grace',
        arrangement: null
      }
    });

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('disables_arrangement_controls_when_library_is_read_only', async () => {
    await connectPhone({
      deckArrangement: { ...SAMPLE_ARRANGEMENT, hasCustomArrangement: true, readOnly: true }
    });
    const user = userEvent.setup();

    await user.click(screen.getByTestId('remote-open-arrangement-prompt'));
    expect(screen.getByTestId('remote-arrangement-reset')).toBeDisabled();
    expect(screen.getByTestId('remote-arrangement-add-Chorus')).toBeDisabled();
    expect(screen.getByTestId('remote-arrangement-down-0')).toBeDisabled();
    expect(screen.getByTestId('remote-arrangement-remove-0')).toBeDisabled();
  });
});

describe('remote/App wide layout (tablet / desktop)', () => {
  beforeEach(() => {
    FakeWebSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeWebSocket);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ pinLength: 6 }) }))
    );
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: true,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {}
      }))
    );
    window.sessionStorage.setItem('presenting_remote_token', 'token-123');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.sessionStorage.clear();
  });

  it('shows_service_plan_and_rail_without_tabs', async () => {
    await connectPhone();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByTestId('remote-service-col')).toBeVisible();
    expect(screen.getByTestId('remote-service-item-b')).toHaveAttribute('data-live', 'true');
    expect(screen.getByTestId('remote-show-states')).toBeVisible();
  });

  it('opens_song_prompt_from_service_header_adds_and_closes', async () => {
    const ws = await connectPhone();
    const user = userEvent.setup();

    await user.click(screen.getByTestId('remote-open-song-prompt'));
    const dialog = screen.getByRole('dialog', { name: 'Add Song' });
    expect(dialog).toBeVisible();
    expect(screen.getByTestId('remote-insert-slot')).toHaveTextContent('AFTER 02');

    await user.type(screen.getByTestId('remote-song-search'), 'grace');
    await user.click(screen.getByTestId('remote-song-search-btn'));
    const query = lastQuery(ws);
    await act(async () => {
      ws.receive({
        type: 'queryResult',
        id: query.id,
        ok: true,
        data: { kind: 'searchSongs', songs: [{ slug: 'amazing-grace', title: 'Amazing Grace' }] }
      });
    });
    await user.click(screen.getByTestId('remote-song-add-amazing-grace'));
    expect(ws.sent).toContainEqual({
      type: 'command',
      command: { type: 'addSong', slug: 'amazing-grace' }
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens_bible_prompt_and_closes_on_escape', async () => {
    await connectPhone();
    const user = userEvent.setup();

    await user.click(screen.getByTestId('remote-open-bible-prompt'));
    expect(screen.getByRole('dialog', { name: 'Add Bible Passage' })).toBeVisible();
    expect(screen.getByTestId('remote-bible-ref')).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens_arrangement_prompt_from_sections_on_wide_layout', async () => {
    await connectPhone({ deckArrangement: SAMPLE_ARRANGEMENT });
    const user = userEvent.setup();

    await user.click(screen.getByTestId('remote-open-arrangement-prompt'));
    expect(screen.getByRole('dialog', { name: 'Customize Arrangement' })).toBeVisible();
    await user.click(screen.getByTestId('remote-prompt-close'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

/**
 * renderer/views/control/InspectorPanel -- Right-bottom switched single-panel Inspector (Groups | Arrangement | Metadata | Overlays).
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, group-colors, control/output/settings stores)
 * Invariant: Single-panel switched Radix Tabs with no duplicate jump list; monospace restricted to numeric/code values.
 */
import type {
  EndOfDeckAction,
  InspectorTabId,
  SongEmptySlideMode,
  TimerState
} from '../../../shared/types';
import { useControlStore } from '../../model/stores/control-store';
import { useOutputStore } from '../../model/stores/output-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { getSectionColorVar } from '../../render/group-colors';
import { Badge, Button, EmptyState, Select, Tabs } from '../ui';
import type { SelectOption, TabItem } from '../ui';
import { ArrangementEditor } from './ArrangementEditor';

const END_OF_DECK_OPTIONS: SelectOption[] = [
  { value: 'stop', label: 'Stop at last slide' },
  { value: 'clear', label: 'Clear lyrics' },
  { value: 'advance', label: 'Advance to next item' }
];

const EMPTY_SLIDE_OPTIONS: SelectOption[] = [
  { value: 'none', label: 'None' },
  { value: 'start', label: 'Start of song' },
  { value: 'end', label: 'End of song' },
  { value: 'both', label: 'Start & End' }
];

function formatCountdownDisplay(timers: readonly TimerState[]): string {
  const active_timer = timers.find((timer) => timer.kind === 'countdown' || timer.showOnOutput);
  if (!active_timer) {
    return '05:00';
  }
  if (active_timer.endMessage) {
    return active_timer.endMessage;
  }
  const ms = active_timer.pausedRemainingMs ?? active_timer.durationMs ?? 300000;
  const total_seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total_seconds / 60);
  const seconds = total_seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Render the Right Inspector with single-panel switched Tabs for Groups (section-type editor),
 * Arrangement (song section sequence & repeats), Metadata (deck info + End of Deck policy), and Overlays (live layer status + quick Clear).
 * Side effect: updates section types, library settings, and cleared output layers via stores.
 */
export function InspectorPanel() {
  const inspector_tab = useControlStore((s) => s.inspectorTab);
  const active_deck = useControlStore((s) => s.activeDeck);
  const active_song = useControlStore((s) => s.activeSong);
  const section_types = useControlStore((s) => s.sectionTypes);
  const output_locked = useControlStore((s) => s.outputLocked);
  const setInspectorTab = useControlStore((s) => s.setInspectorTab);
  const setSectionType = useControlStore((s) => s.setSectionType);
  const setDefaultSongEmptySlide = useControlStore((s) => s.setDefaultSongEmptySlide);
  const openSongPropertiesModal = useControlStore((s) => s.openSongPropertiesModal);

  const end_of_deck_action = useSettingsStore((s) => s.library.endOfDeckAction);
  const default_song_empty_slide = useSettingsStore((s) => s.library.defaultSongEmptySlide);
  const updateLibrarySettings = useSettingsStore((s) => s.updateLibrarySettings);

  const output_state = useOutputStore((s) => s.outputState);
  const clearLayer = useOutputStore((s) => s.clearLayer);

  const section_type_options: SelectOption[] = section_types.map((st) => ({
    value: st.id,
    label: st.label
  }));

  const content_live =
    !output_state.cleared.content &&
    (output_state.content.lines.length > 0 || (output_state.content.elements?.length ?? 0) > 0);
  const bg_live =
    output_state.background !== null ||
    (!output_state.cleared.bg && output_state.emptyBackground !== null);
  const message_live = !output_state.cleared.message && Boolean(output_state.message?.visible);
  const ticker_live =
    message_live && output_state.message?.mode === 'scroll';
  const countdown_live =
    !output_state.cleared.overlay && output_state.timers.some((timer) => timer.showOnOutput);

  const tabs: TabItem[] = [
    {
      value: 'groups',
      label: 'Groups',
      content: (
        <div data-testid="inspector-panel-groups">
          {!active_deck || active_deck.sections.length === 0 ? (
            <EmptyState
              title="No sections"
              description="Select an item to assign section group types."
            />
          ) : (
            <div className="studio-group-list">
              {active_deck.sections
                .filter((section) => !section.id.startsWith('sec-blank-'))
                .map((section) => (
                  <div key={section.id} className="studio-group-row">
                    <div className="studio-group-row-label">
                      <span
                        className="studio-section-swatch"
                        style={{ backgroundColor: getSectionColorVar(section.type, section_types) }}
                        aria-hidden="true"
                      />
                      <span>{section.label}</span>
                    </div>
                    <Select
                      ariaLabel={`Section type for ${section.label}`}
                      value={section.type}
                      options={section_type_options}
                      onValueChange={(next_type) => setSectionType(section.id, next_type)}
                    />
                  </div>
                ))}
            </div>
          )}
        </div>
      )
    },
    {
      value: 'arrangement',
      label: 'Arrangement',
      content: (
        <div data-testid="inspector-panel-arrangement">
          {!active_song || active_song.sections.length === 0 ? (
            <EmptyState
              title="No song selected"
              description="Select a saved song from the Songs tab to reorder or repeat sections."
            />
          ) : (
            <ArrangementEditor />
          )}
        </div>
      )
    },
    {
      value: 'metadata',
      label: 'Metadata',
      content: (
        <div className="studio-meta-grid" data-testid="inspector-panel-metadata">
          <span className="studio-meta-label">Title</span>
          <span className="studio-meta-value">{active_deck?.title ?? 'No item selected'}</span>
          <span className="studio-meta-label">Author</span>
          <span className="studio-meta-value">{active_deck?.author ?? '--'}</span>
          <span className="studio-meta-label">Key</span>
          <span className="studio-meta-value">
            {active_deck?.key ? `Key: ${active_deck.key}` : '--'}
          </span>
          <span className="studio-meta-label">CCLI</span>
          <span className="studio-meta-value studio-mono">{active_deck?.ccli ?? '--'}</span>
          <span className="studio-meta-label">Copyright</span>
          <span className="studio-meta-value">{active_deck?.copyright ?? '--'}</span>
          <span className="studio-meta-label">Tags</span>
          <div className="studio-tag-list">
            {active_song && active_song.tags.length > 0 ? (
              active_song.tags.map((tag) => (
                <Badge key={tag} tone="neutral">
                  {tag}
                </Badge>
              ))
            ) : (
              <span className="studio-meta-value">--</span>
            )}
          </div>
          {active_song && (
            <>
              <span className="studio-meta-label">Properties</span>
              <div>
                <Button
                  size="sm"
                  variant="secondary"
                  className="studio-meta-edit-btn"
                  onClick={() => void openSongPropertiesModal(active_song.slug)}
                >
                  Edit Properties…
                </Button>
              </div>
            </>
          )}
          <span className="studio-meta-label">End of Deck</span>
          <Select
            ariaLabel="End of Deck"
            value={end_of_deck_action}
            options={END_OF_DECK_OPTIONS}
            onValueChange={(next_action) => {
              void updateLibrarySettings({ endOfDeckAction: next_action as EndOfDeckAction });
            }}
          />
          <span className="studio-meta-label">Empty Slide</span>
          <Select
            ariaLabel="Empty Slide"
            value={default_song_empty_slide}
            options={EMPTY_SLIDE_OPTIONS}
            onValueChange={(next_mode) => {
              void setDefaultSongEmptySlide(next_mode as SongEmptySlideMode);
            }}
          />
        </div>
      )
    },
    {
      value: 'overlays',
      label: 'Overlays',
      content: (
        <div data-testid="inspector-panel-overlays">
          <div className="studio-overlay-row">
            <span>Content</span>
            <div className="studio-overlay-actions">
              <Badge tone={content_live ? 'accent' : 'neutral'}>
                {content_live ? 'Live' : output_state.cleared.content ? 'Cleared' : 'Empty'}
              </Badge>
              <Button size="sm" variant="ghost" onClick={() => clearLayer('content')}>
                Clear
              </Button>
            </div>
          </div>
          <div className="studio-overlay-row">
            <span>Background</span>
            <div className="studio-overlay-actions">
              <Badge tone={bg_live ? 'accent' : 'neutral'}>
                {bg_live ? 'Live' : output_state.cleared.bg ? 'Cleared' : 'None'}
              </Badge>
              <Button size="sm" variant="ghost" onClick={() => clearLayer('bg')}>
                Clear
              </Button>
            </div>
          </div>
          <div className="studio-overlay-row">
            <span>Lower-third message</span>
            <div className="studio-overlay-actions">
              <Badge tone={message_live ? 'accent' : 'neutral'}>
                {message_live ? 'Live' : 'Off'}
              </Badge>
              <Button size="sm" variant="ghost" onClick={() => clearLayer('message')}>
                Clear
              </Button>
            </div>
          </div>
          <div className="studio-overlay-row">
            <span>Countdown</span>
            <div className="studio-overlay-actions">
              <span className="studio-mono">{formatCountdownDisplay(output_state.timers)}</span>
              <Badge tone={countdown_live ? 'accent' : 'neutral'}>
                {countdown_live ? 'Live' : 'Idle'}
              </Badge>
              <Button size="sm" variant="ghost" onClick={() => clearLayer('overlay')}>
                Clear
              </Button>
            </div>
          </div>
          <div className="studio-overlay-row">
            <span>Ticker</span>
            <Badge tone={ticker_live ? 'accent' : 'neutral'}>
              {ticker_live ? 'Active' : 'Idle'}
            </Badge>
          </div>
          <div className="studio-overlay-row">
            <span>Output Lock</span>
            <Badge tone={output_locked ? 'warning' : 'neutral'}>
              {output_locked ? 'Locked' : 'Unlocked'}
            </Badge>
          </div>
        </div>
      )
    }
  ];

  return (
    <section className="studio-panel" data-testid="panel-inspector" aria-label="Inspector">
      <Tabs
        className="studio-inspector-tabs"
        items={tabs}
        value={inspector_tab}
        onValueChange={(next_value) => setInspectorTab(next_value as InspectorTabId)}
        variant="underline"
        ariaLabel="Inspector Sections"
      />
    </section>
  );
}

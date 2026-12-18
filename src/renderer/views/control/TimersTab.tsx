/**
 * renderer/views/control/TimersTab -- Bottom Bin Timers/Countdown/Clock tab matching FigCraft #1620 (`M10`).
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, render/timers, render/stage-helpers, control-store)
 * Invariant: Computes live countdown/elapsed/clock displays locally every 1s from OutputState.timers anchors (zero per-second IPC).
 */
import IconEyeOff from '@tabler/icons-react/icons/IconEyeOff';
import IconPlayerPause from '@tabler/icons-react/icons/IconPlayerPause';
import IconPlayerPlay from '@tabler/icons-react/icons/IconPlayerPlay';
import IconRefresh from '@tabler/icons-react/icons/IconRefresh';
import { useEffect, useState } from 'react';
import { TIMER_NAME_MAX_LENGTH } from '../../../shared/timer-names';
import type { ClockFormat, TimerKind, TimerOverlayPosition, TimerState } from '../../../shared/types';
import { useControlStore } from '../../model/stores/control-store';
import { detectLocaleUses12Hour } from '../../render/stage-helpers';
import { formatDurationMs, formatTimerClock, parseDurationInput } from '../../render/timers';
import { Badge, Button, ContextMenu, IconButton, Select, Tabs, TextInput } from '../ui';
import type { ContextMenuEntry, SelectOption, TabItem } from '../ui';
import './stage-mode.css';

const QUICK_PRESET_MINUTES = [5, 10, 15] as const;

const MODE_TABS: TabItem[] = [
  { value: 'countdown', label: 'CD' },
  { value: 'countdownTo', label: 'To Time' },
  { value: 'elapsed', label: 'Up' },
  { value: 'clock', label: 'Clock' }
];

const POSITION_OPTIONS: SelectOption[] = [
  { value: 'top-right', label: 'Top-Right' },
  { value: 'top-left', label: 'Top-Left' },
  { value: 'bottom-right', label: 'Bottom-Right' },
  { value: 'bottom-left', label: 'Bottom-Left' }
];

function kindBadgeLabel(kind: TimerKind): string {
  switch (kind) {
    case 'countdown':
      return 'CD';
    case 'countdownTo':
      return 'TO';
    case 'elapsed':
      return 'UP';
    case 'clock':
      return 'CLK';
  }
}

function positionDisplayLabel(position: TimerOverlayPosition | undefined): string {
  const found = POSITION_OPTIONS.find((opt) => opt.value === position);
  return found ? found.label : 'Top-Right';
}

/**
 * Render Timers tab right-aligned BinTabBar header actions (shortcut hint + quick Start/Pause).
 */
export function TimersTabHeaderActions() {
  const timers = useControlStore((s) => s.timers);
  const selected_id = useControlStore((s) => s.selectedTimerId);
  const toggleTimerStartPause = useControlStore((s) => s.toggleTimerStartPause);

  const primary =
    timers.find((t) => t.id === selected_id && t.kind !== 'clock') ??
    timers.find((t) => t.kind === 'countdown' || t.kind === 'countdownTo') ??
    timers[0];
  const is_running = primary?.status === 'running';

  return (
    <>
      <Badge tone="neutral" className="studio-mono">
        Ctrl+F5
      </Badge>
      {primary && primary.kind !== 'clock' && (
        <Button
          size="sm"
          variant={is_running ? 'primary' : 'secondary'}
          data-testid="timers-header-toggle"
          onClick={() => toggleTimerStartPause(primary.id)}
        >
          {is_running ? <IconPlayerPause size={13} stroke={2} /> : <IconPlayerPlay size={13} stroke={2} />}
          {is_running ? 'Pause' : 'Start'}
        </Button>
      )}
    </>
  );
}

/**
 * Render the Bottom Bin Timers tab (`TimersTab.tsx`, FigCraft #1620):
 * Left list of the 4 built-in timers with live displays and `Out` / `Stg` toggles,
 * Right `ADJUST DISPLAY` pane with mode switcher, duration/target time input, `-1m/+1m/+5m` nudges,
 * placement selector, `Out`/`Stg`/`Overrun` pills, and Start/Pause / Reset / Hide controls.
 */
export function TimersTab() {
  const timers = useControlStore((s) => s.timers);
  const selected_id = useControlStore((s) => s.selectedTimerId);
  const selectTimer = useControlStore((s) => s.selectTimer);
  const toggleTimerStartPause = useControlStore((s) => s.toggleTimerStartPause);
  const resetTimerById = useControlStore((s) => s.resetTimerById);
  const nudgeTimerById = useControlStore((s) => s.nudgeTimerById);
  const setTimerDuration = useControlStore((s) => s.setTimerDuration);
  const setTimerTarget = useControlStore((s) => s.setTimerTarget);
  const updateTimerConfig = useControlStore((s) => s.updateTimerConfig);
  const hideTimerById = useControlStore((s) => s.hideTimerById);
  const renameTimer = useControlStore((s) => s.renameTimer);
  const [renaming_id, setRenamingId] = useState<string | null>(null);
  const [name_draft, setNameDraft] = useState<string>('');

  const [now_epoch_ms, setNowEpochMs] = useState<number>(() => Date.now());
  const selected_timer = timers.find((t) => t.id === selected_id) ?? timers[0];
  const [time_draft, setTimeDraft] = useState<string>(() =>
    selected_timer?.kind === 'countdownTo'
      ? (selected_timer.targetTimeText ?? '10:00')
      : formatDurationMs(selected_timer?.durationMs ?? 5 * 60_000)
  );
  const [end_message_draft, setEndMessageDraft] = useState<string>(
    () => selected_timer?.endMessage ?? ''
  );
  const [threshold_draft, setThresholdDraft] = useState<string>(() =>
    selected_timer?.elapsedThresholdMs ? formatDurationMs(selected_timer.elapsedThresholdMs) : ''
  );

  useEffect(() => {
    setNowEpochMs(Date.now());
  }, [timers]);

  useEffect(() => {
    const interval = setInterval(() => {
      setNowEpochMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!selected_timer) {
      return;
    }
    setTimeDraft(
      selected_timer.kind === 'countdownTo'
        ? (selected_timer.targetTimeText ?? '10:00')
        : formatDurationMs(selected_timer.durationMs ?? 5 * 60_000)
    );
    setEndMessageDraft(selected_timer.endMessage ?? '');
    setThresholdDraft(
      selected_timer.elapsedThresholdMs ? formatDurationMs(selected_timer.elapsedThresholdMs) : ''
    );
  }, [
    selected_timer?.id,
    selected_timer?.kind,
    selected_timer?.durationMs,
    selected_timer?.targetTimeText,
    selected_timer?.endMessage,
    selected_timer?.elapsedThresholdMs
  ]);

  const uses_12h = detectLocaleUses12Hour();
  const countdown_timer =
    (selected_timer?.kind === 'countdown' ? selected_timer : undefined) ??
    timers.find((t) => t.kind === 'countdown') ??
    timers[0];
  const countdown_to_timer =
    (selected_timer?.kind === 'countdownTo' ? selected_timer : undefined) ??
    timers.find((t) => t.kind === 'countdownTo');

  const commitTimeDraft = (): void => {
    if (!selected_timer) {
      return;
    }
    if (selected_timer.kind === 'countdownTo') {
      if (time_draft.trim()) {
        setTimerTarget(selected_timer.id, time_draft);
      }
      return;
    }
    if (selected_timer.kind === 'countdown') {
      const parsed_ms = parseDurationInput(time_draft);
      if (parsed_ms !== null) {
        setTimerDuration(selected_timer.id, parsed_ms);
      }
    }
  };

  const commitThresholdDraft = (): void => {
    if (!selected_timer || selected_timer.kind !== 'elapsed') {
      return;
    }
    const trimmed = threshold_draft.trim();
    if (!trimmed) {
      updateTimerConfig(selected_timer.id, { elapsedThresholdMs: undefined });
      return;
    }
    const parsed_ms = parseDurationInput(trimmed);
    if (parsed_ms !== null) {
      updateTimerConfig(selected_timer.id, {
        elapsedThresholdMs: parsed_ms > 0 ? parsed_ms : undefined
      });
    }
  };

  const startRename = (timer: TimerState): void => {
    setNameDraft(timer.label ?? timer.id);
    setRenamingId(timer.id);
  };

  const commitRename = (): void => {
    if (renaming_id) {
      renameTimer(renaming_id, name_draft);
      setRenamingId(null);
    }
  };

  const buildRowContextMenu = (timer: TimerState): ContextMenuEntry[] => [
    {
      id: `timer-rename-item-${timer.id}`,
      label: 'Rename…',
      // Deferred so the closing menu cannot pull focus back off the new input.
      onSelect: () => setTimeout(() => startRename(timer), 0)
    },
    { type: 'separator' as const, id: `timer-rename-sep-${timer.id}` },
    ...(timer.kind !== 'clock'
      ? [
          {
            id: `timer-toggle-${timer.id}`,
            label: timer.status === 'running' ? 'Pause' : 'Start',
            icon:
              timer.status === 'running' ? (
                <IconPlayerPause size={14} stroke={2} />
              ) : (
                <IconPlayerPlay size={14} stroke={2} />
              ),
            onSelect: () => toggleTimerStartPause(timer.id)
          },
          {
            id: `timer-reset-${timer.id}`,
            label: 'Reset',
            icon: <IconRefresh size={14} stroke={2} />,
            onSelect: () => resetTimerById(timer.id)
          },
          { type: 'separator' as const, id: `timer-sep-${timer.id}` }
        ]
      : []),
    {
      id: `timer-out-${timer.id}`,
      label: timer.showOnOutput ? 'Hide on Output' : 'Show on Output',
      onSelect: () => updateTimerConfig(timer.id, { showOnOutput: !timer.showOnOutput })
    },
    {
      id: `timer-stg-${timer.id}`,
      label: timer.showOnStage ? 'Hide on Stage' : 'Show on Stage',
      onSelect: () => updateTimerConfig(timer.id, { showOnStage: !timer.showOnStage })
    },
    {
      id: `timer-hide-${timer.id}`,
      label: 'Hide Everywhere',
      icon: <IconEyeOff size={14} stroke={2} />,
      onSelect: () => hideTimerById(timer.id)
    }
  ];

  if (!selected_timer) {
    return null;
  }

  const selected_is_running = selected_timer.status === 'running';

  return (
    <div className="studio-timers-tab" data-testid="bottom-panel-timers">
      {/* Left list: 4 built-in timer rows */}
      <div className="studio-timers-list" role="listbox" aria-label="Timers">
        {timers.map((timer) => {
          const is_selected = timer.id === selected_timer.id;
          const formatted = formatTimerClock(timer, now_epoch_ms);
          const is_running = timer.status === 'running' && timer.kind !== 'clock';

          return (
            <ContextMenu key={timer.id} items={buildRowContextMenu(timer)}>
              <div
                role="option"
                aria-selected={is_selected}
                tabIndex={0}
                className="studio-timer-row"
                data-selected={String(is_selected)}
                data-running={String(is_running)}
                data-overrun={String(formatted.isOverrun)}
                data-testid={`timer-row-${timer.id}`}
                onClick={() => selectTimer(timer.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    selectTimer(timer.id);
                  }
                }}
              >
                <span
                  className="studio-timer-kind-pill studio-mono"
                  data-active={String(is_running)}
                >
                  {kindBadgeLabel(timer.kind)}
                </span>
                {renaming_id === timer.id ? (
                  <input
                    autoFocus
                    className="studio-timer-name studio-timer-name-input"
                    aria-label="Timer name"
                    data-testid={`timer-rename-${timer.id}`}
                    maxLength={TIMER_NAME_MAX_LENGTH}
                    value={name_draft}
                    onFocus={(event) => event.target.select()}
                    onChange={(event) => setNameDraft(event.target.value)}
                    onClick={(event) => event.stopPropagation()}
                    onBlur={commitRename}
                    onKeyDown={(event) => {
                      event.stopPropagation();
                      if (event.key === 'Enter') {
                        commitRename();
                      } else if (event.key === 'Escape') {
                        setRenamingId(null);
                      }
                    }}
                  />
                ) : (
                  <span className="studio-timer-name" onDoubleClick={() => startRename(timer)}>
                    {timer.label ?? timer.id}
                  </span>
                )}
                <span
                  className={
                    formatted.isBlinking
                      ? 'studio-timer-value studio-mono timer-alert-blinking'
                      : 'studio-timer-value studio-mono'
                  }
                  data-testid={`timer-value-${timer.id}`}
                  data-overrun={String(formatted.isOverrun)}
                  data-blinking={String(formatted.isBlinking)}
                  data-active={String(is_running)}
                >
                  {formatted.text}
                </span>

                <div
                  className="studio-timer-row-actions"
                  onClick={(event) => event.stopPropagation()}
                >
                  {timer.kind === 'clock' ? (
                    (() => {
                      const effective_12h =
                        timer.clockFormat === '12h'
                          ? true
                          : timer.clockFormat === '24h'
                            ? false
                            : uses_12h;
                      return (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="studio-timer-route-btn studio-mono"
                          data-testid={`timer-clock-format-${timer.id}`}
                          onClick={() =>
                            updateTimerConfig(timer.id, {
                              clockFormat: effective_12h ? '24h' : '12h'
                            })
                          }
                        >
                          {effective_12h ? '12h' : '24h'}
                        </Button>
                      );
                    })()
                  ) : (
                    <IconButton
                      size="sm"
                      variant={is_running ? 'primary' : 'ghost'}
                      label={is_running ? `Pause ${timer.label ?? timer.id}` : `Start ${timer.label ?? timer.id}`}
                      data-testid={`timer-play-${timer.id}`}
                      icon={
                        is_running ? (
                          <IconPlayerPause size={14} stroke={2} />
                        ) : (
                          <IconPlayerPlay size={14} stroke={2} />
                        )
                      }
                      onClick={() => toggleTimerStartPause(timer.id)}
                    />
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    className="studio-timer-route-btn studio-timer-route-btn--out"
                    data-active={String(timer.showOnOutput)}
                    data-testid={`timer-out-${timer.id}`}
                    onClick={() =>
                      updateTimerConfig(timer.id, { showOnOutput: !timer.showOnOutput })
                    }
                  >
                    Out
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="studio-timer-route-btn studio-timer-route-btn--stg"
                    data-active={String(timer.showOnStage)}
                    data-testid={`timer-stg-${timer.id}`}
                    onClick={() =>
                      updateTimerConfig(timer.id, { showOnStage: !timer.showOnStage })
                    }
                  >
                    Stg
                  </Button>
                </div>
              </div>
            </ContextMenu>
          );
        })}
      </div>

      {/* Right pane: Adjust Display (FigCraft #1620) */}
      <div className="studio-timers-adjust" data-testid="timers-adjust-pane">
        <div className="studio-timers-adjust-header">
          <span className="studio-edit-pane-title">Adjust Display</span>
          <span className="studio-timers-pos-label studio-mono">
            {positionDisplayLabel(selected_timer.position)}
          </span>
        </div>

        <Tabs
          items={MODE_TABS}
          value={selected_timer.kind}
          onValueChange={(next_kind) =>
            updateTimerConfig(selected_timer.id, { kind: next_kind as TimerKind })
          }
          ariaLabel="Timer Mode"
          className="studio-timers-mode-tabs"
        />

        <div className="studio-timers-nudge-row">
          {selected_timer.kind === 'countdown' || selected_timer.kind === 'countdownTo' ? (
            <TextInput
              aria-label={selected_timer.kind === 'countdownTo' ? 'Target Time' : 'Duration'}
              className="studio-timers-time-input studio-mono"
              data-testid="timers-time-input"
              value={time_draft}
              placeholder={selected_timer.kind === 'countdownTo' ? '10:30' : '05:00'}
              onChange={(event) => setTimeDraft(event.target.value)}
              onBlur={commitTimeDraft}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  commitTimeDraft();
                }
              }}
            />
          ) : (
            <div className="studio-timers-readonly-value studio-mono">
              {formatTimerClock(selected_timer, now_epoch_ms).text}
            </div>
          )}

          <Button
            size="sm"
            variant="secondary"
            className="studio-mono"
            disabled={selected_timer.kind === 'clock'}
            data-testid="timers-nudge-minus-1m"
            onClick={() => nudgeTimerById(selected_timer.id, -60_000)}
          >
            -1m
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="studio-mono"
            disabled={selected_timer.kind === 'clock'}
            data-testid="timers-nudge-plus-1m"
            onClick={() => nudgeTimerById(selected_timer.id, 60_000)}
          >
            +1m
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="studio-mono"
            disabled={selected_timer.kind === 'clock'}
            data-testid="timers-nudge-plus-5m"
            onClick={() => nudgeTimerById(selected_timer.id, 5 * 60_000)}
          >
            +5m
          </Button>
          <div className="studio-timers-pos-select">
            <Select
              ariaLabel="Overlay Placement"
              options={POSITION_OPTIONS}
              value={selected_timer.position ?? 'top-right'}
              onValueChange={(pos) =>
                updateTimerConfig(selected_timer.id, { position: pos as TimerOverlayPosition })
              }
            />
          </div>
        </div>

        <div className="studio-timers-nudge-row" data-testid="timers-preset-row">
          {QUICK_PRESET_MINUTES.map((mins) => (
            <Button
              key={mins}
              size="sm"
              variant="secondary"
              className="studio-mono"
              data-testid={`timers-preset-${mins}m`}
              onClick={() => {
                if (!countdown_timer) {
                  return;
                }
                selectTimer(countdown_timer.id);
                setTimerDuration(countdown_timer.id, mins * 60_000);
              }}
            >
              {`${String(mins).padStart(2, '0')}:00`}
            </Button>
          ))}
          {countdown_to_timer && (
            <Button
              size="sm"
              variant="secondary"
              data-testid="timers-preset-target"
              onClick={() => {
                selectTimer(countdown_to_timer.id);
                setTimerTarget(countdown_to_timer.id, '10:30');
                toggleTimerStartPause(countdown_to_timer.id);
              }}
            >
              Target 10:30 AM
            </Button>
          )}
        </div>

        <div className="studio-timers-show-row">
          <span className="studio-meta-label">Show:</span>
          <Button
            size="sm"
            variant="secondary"
            className="studio-timer-route-btn studio-timer-route-btn--out"
            data-active={String(selected_timer.showOnOutput)}
            data-testid="timers-adjust-out"
            onClick={() =>
              updateTimerConfig(selected_timer.id, {
                showOnOutput: !selected_timer.showOnOutput
              })
            }
          >
            ● Out
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="studio-timer-route-btn studio-timer-route-btn--stg"
            data-active={String(selected_timer.showOnStage)}
            data-testid="timers-adjust-stg"
            onClick={() =>
              updateTimerConfig(selected_timer.id, {
                showOnStage: !selected_timer.showOnStage
              })
            }
          >
            ● Stg
          </Button>
          {(selected_timer.kind === 'countdown' || selected_timer.kind === 'countdownTo') && (
            <Button
              size="sm"
              variant="secondary"
              className="studio-timer-route-btn studio-timer-route-btn--overrun"
              data-active={String(Boolean(selected_timer.allowOverrun))}
              data-testid="timers-adjust-overrun"
              onClick={() =>
                updateTimerConfig(selected_timer.id, {
                  allowOverrun: !selected_timer.allowOverrun
                })
              }
            >
              ● Overrun
            </Button>
          )}
          {(selected_timer.kind === 'countdown' || selected_timer.kind === 'countdownTo') && (
            <TextInput
              aria-label="End Message"
              className="studio-timers-end-msg"
              data-testid="timers-end-message"
              value={end_message_draft}
              placeholder="End message (optional)"
              onChange={(event) => setEndMessageDraft(event.target.value)}
              onBlur={() =>
                updateTimerConfig(selected_timer.id, {
                  endMessage: end_message_draft.trim() || undefined
                })
              }
            />
          )}
          {selected_timer.kind === 'elapsed' && (
            <>
              <span className="studio-meta-label">Limit:</span>
              <TextInput
                aria-label="Elapsed Threshold"
                className="studio-timers-threshold-input studio-mono"
                data-testid="timers-threshold-input"
                value={threshold_draft}
                placeholder="Off (e.g. 35:00)"
                onChange={(event) => setThresholdDraft(event.target.value)}
                onBlur={commitThresholdDraft}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    commitThresholdDraft();
                  }
                }}
              />
            </>
          )}
          {selected_timer.kind === 'clock' && (
            <>
              <span className="studio-meta-label">Format:</span>
              {(['auto', '12h', '24h'] as const satisfies readonly ClockFormat[]).map((fmt) => {
                const is_active = (selected_timer.clockFormat ?? 'auto') === fmt;
                const label = fmt === 'auto' ? `Auto (${uses_12h ? '12h' : '24h'})` : fmt.toUpperCase();
                return (
                  <Button
                    key={fmt}
                    size="sm"
                    variant="secondary"
                    className="studio-timer-route-btn studio-timer-route-btn--out"
                    data-active={String(is_active)}
                    data-testid={`timers-clock-format-${fmt}`}
                    onClick={() => updateTimerConfig(selected_timer.id, { clockFormat: fmt })}
                  >
                    {label}
                  </Button>
                );
              })}
            </>
          )}
        </div>

        <div className="studio-timers-cta-row">
          <Button
            size="md"
            variant="primary"
            disabled={selected_timer.kind === 'clock'}
            data-testid="timers-adjust-start-pause"
            onClick={() => toggleTimerStartPause(selected_timer.id)}
          >
            {selected_is_running ? (
              <IconPlayerPause size={14} stroke={2} />
            ) : (
              <IconPlayerPlay size={14} stroke={2} />
            )}
            {selected_is_running ? 'Pause' : 'Start'}
          </Button>
          <Button
            size="md"
            variant="secondary"
            disabled={selected_timer.kind === 'clock'}
            data-testid="timers-adjust-reset"
            onClick={() => resetTimerById(selected_timer.id)}
          >
            Reset
          </Button>
          <Button
            size="md"
            variant="danger"
            data-testid="timers-adjust-hide"
            onClick={() => hideTimerById(selected_timer.id)}
          >
            Hide
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * renderer/views/control/PreviewPanel -- Right-top Live Preview 16:9 OutputView, ContextMenu, show-state controls, transport bar, and per-layer clear row.
 * Layer: renderer/views/control  Rank: 5  (composes OutputView, group-colors, views/ui/*, control-store, and output-store)
 * Invariant: Renders <OutputView muteMedia /> so Preview == Output; Row 1/Row 2 keep M1 2x2 geometry and Row 3 hosts per-layer clear controls.
 */
import IconAlignLeft from '@tabler/icons-react/icons/IconAlignLeft';
import IconChevronLeft from '@tabler/icons-react/icons/IconChevronLeft';
import IconChevronRight from '@tabler/icons-react/icons/IconChevronRight';
import IconChevronsRight from '@tabler/icons-react/icons/IconChevronsRight';
import IconCircleDot from '@tabler/icons-react/icons/IconCircleDot';
import IconClock from '@tabler/icons-react/icons/IconClock';
import IconLock from '@tabler/icons-react/icons/IconLock';
import IconLockOpen from '@tabler/icons-react/icons/IconLockOpen';
import IconMusic from '@tabler/icons-react/icons/IconMusic';
import IconPhoto from '@tabler/icons-react/icons/IconPhoto';
import IconSquare from '@tabler/icons-react/icons/IconSquare';
import IconSquareFilled from '@tabler/icons-react/icons/IconSquareFilled';
import IconTypography from '@tabler/icons-react/icons/IconTypography';
import IconX from '@tabler/icons-react/icons/IconX';
import type { ReactNode } from 'react';
import type { ClearLayerTarget } from '../../../shared/types';
import { useControlStore } from '../../model/stores/control-store';
import { useOutputStore } from '../../model/stores/output-store';
import { OutputView } from '../../render/OutputView';
import { buildFlatDeckSlides } from '../../render/group-colors';
import { Badge, Button, ContextMenu, IconButton } from '../ui';
import type { ContextMenuEntry } from '../ui';

const SCREEN_OVERRIDE_BUTTONS: ReadonlyArray<{
  state: 'black' | 'logo';
  label: string;
  icon: ReactNode;
}> = [
  { state: 'black', label: 'Black', icon: <IconSquareFilled size={13} stroke={2} /> },
  { state: 'logo', label: 'Logo', icon: <IconCircleDot size={13} stroke={2} /> }
];

/**
 * Render the Live Preview panel with 16:9 OutputView + ContextMenu, 3-tile show-state rail,
 * full-width transport bar with Output Lock, and Active Layers tile bar with Clear All.
 * Side effect: updates OutputState via useOutputStore and lock/transport state via useControlStore.
 */
export function PreviewPanel() {
  const output_state = useOutputStore((s) => s.outputState);
  const setOutput = useOutputStore((s) => s.setOutput);
  const toggleClearHold = useOutputStore((s) => s.toggleClearHold);
  const toggleScreenOverride = useOutputStore((s) => s.toggleScreenOverride);
  const setScreenOverride = useOutputStore((s) => s.setScreenOverride);
  const clearLayer = useOutputStore((s) => s.clearLayer);

  const active_deck = useControlStore((s) => s.activeDeck);
  const output_locked = useControlStore((s) => s.outputLocked);
  const outputs_open = useControlStore((s) => s.outputsOpen);
  const stepSlide = useControlStore((s) => s.stepSlide);
  const toggleOutputLock = useControlStore((s) => s.toggleOutputLock);
  const setLogoMedia = useControlStore((s) => s.setLogoMedia);

  const has_slides = buildFlatDeckSlides(active_deck).length > 0;
  const is_clear_active = output_state.clearHeld ?? output_state.showState === 'clear';
  const active_screen_override: 'program' | 'black' | 'logo' =
    output_state.showState === 'black' || output_state.showState === 'logo'
      ? output_state.showState
      : 'program';

  const handleClearAll = (): void => {
    if (output_state.showState !== 'program' || is_clear_active) {
      setOutput({ showState: 'program', clearHeld: false });
    }
    clearLayer('all');
  };

  const content_active =
    !output_state.cleared.content &&
    (output_state.content.lines.length > 0 || (output_state.content.elements?.length ?? 0) > 0);
  const bg_active =
    output_state.background !== null ||
    (!output_state.cleared.bg && output_state.emptyBackground !== null);
  const msg_active = !output_state.cleared.message && Boolean(output_state.message?.visible);
  const overlay_active =
    !output_state.cleared.overlay &&
    (Boolean(output_state.alert?.visible) ||
      output_state.timers.some((timer) => timer.showOnOutput) ||
      Boolean(output_state.props?.some((prop) => prop.visible)));
  const audio_active = !output_state.cleared.audio && output_state.audio.status !== 'idle';

  // Clear hides only text, so a background still on screen keeps the stage live.
  const is_stage_live =
    (output_state.showState === 'program' && (content_active || bg_active)) ||
    (output_state.showState === 'clear' && bg_active);
  const active_layer_count = [
    content_active,
    bg_active,
    msg_active,
    overlay_active,
    audio_active
  ].filter(Boolean).length;

  const layer_buttons: ReadonlyArray<{
    target: ClearLayerTarget;
    label: string;
    active: boolean;
    icon: ReactNode;
  }> = [
    {
      target: 'content',
      label: 'Content',
      active: content_active,
      icon: <IconTypography size={14} stroke={2} />
    },
    { target: 'bg', label: 'Bg', active: bg_active, icon: <IconPhoto size={14} stroke={2} /> },
    {
      target: 'message',
      label: 'Msg',
      active: msg_active,
      icon: <IconAlignLeft size={14} stroke={2} />
    },
    {
      target: 'overlay',
      label: 'Overlay',
      active: overlay_active,
      icon: <IconClock size={14} stroke={2} />
    },
    {
      target: 'audio',
      label: 'Audio',
      active: audio_active,
      icon: <IconMusic size={14} stroke={2} />
    }
  ];

  const preview_context_items: ContextMenuEntry[] = [
    {
      id: 'ctx-clear-content',
      label: 'Clear Content',
      onSelect: () => clearLayer('content')
    },
    {
      id: 'ctx-clear-bg',
      label: 'Clear Background',
      onSelect: () => clearLayer('bg')
    },
    {
      id: 'ctx-clear-all',
      label: 'Clear All',
      danger: true,
      onSelect: handleClearAll
    },
    { type: 'separator', id: 'ctx-sep-show-state' },
    {
      type: 'radio-group',
      id: 'ctx-show-state',
      value: active_screen_override,
      onValueChange: (val) => setScreenOverride(val as 'program' | 'black' | 'logo'),
      options: [
        { value: 'program', label: 'Program' },
        { value: 'black', label: 'Black' },
        { value: 'logo', label: 'Logo' }
      ]
    },
    {
      type: 'checkbox',
      id: 'ctx-clear-hold',
      label: 'Clear',
      checked: is_clear_active,
      onCheckedChange: () => toggleClearHold()
    },
    {
      id: 'ctx-clear-logo-media',
      label: 'Clear Logo Media',
      disabled: !output_state.logoMedia,
      onSelect: () => {
        void setLogoMedia(null);
      }
    },
    { type: 'separator', id: 'ctx-sep-lock' },
    {
      type: 'checkbox',
      id: 'ctx-lock-output',
      label: 'Lock Output',
      checked: output_locked,
      onCheckedChange: () => toggleOutputLock()
    }
  ];

  const output_badge_tone = outputs_open.output ? 'success' : is_stage_live ? 'accent' : 'neutral';

  return (
    <section className="studio-panel" data-testid="panel-preview" aria-label="Live Preview">
      <div className="studio-panel-header">
        <h2 className="studio-panel-title">LIVE PREVIEW</h2>
        <div className="studio-preview-badges">
          {output_locked && <Badge tone="warning">LOCKED</Badge>}
          <Badge tone={output_badge_tone} className="studio-preview-output-badge">
            <span className="studio-preview-output-dot" aria-hidden="true" />
            OUTPUT
          </Badge>
        </div>
      </div>

      <div className="studio-panel-body studio-preview-body">
        <div className="studio-preview-content">
          <div className="studio-preview-grid" data-testid="preview-transport">
            <ContextMenu items={preview_context_items}>
              <div
                className="studio-preview-stage"
                data-testid="preview-stage"
                data-live={String(is_stage_live)}
              >
                <OutputView state={output_state} muteMedia />
              </div>
            </ContextMenu>

            <div className="studio-preview-states" data-testid="preview-states">
              <Button
                size="sm"
                className="studio-state-tile"
                variant={is_clear_active ? 'primary' : 'secondary'}
                aria-pressed={is_clear_active}
                onClick={() => toggleClearHold()}
              >
                <IconSquare size={13} stroke={2} />
                <span>Clear</span>
              </Button>
              {SCREEN_OVERRIDE_BUTTONS.map((item) => {
                const is_active = output_state.showState === item.state;
                return (
                  <Button
                    key={item.state}
                    size="sm"
                    className="studio-state-tile"
                    variant={is_active ? 'primary' : 'secondary'}
                    aria-pressed={is_active}
                    onClick={() => toggleScreenOverride(item.state)}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Button>
                );
              })}
            </div>

            <div className="studio-transport-group" data-testid="preview-transport-group">
              <Button
                size="sm"
                variant="secondary"
                className="studio-transport-btn"
                disabled={!has_slides}
                onClick={() => stepSlide('prev')}
              >
                <IconChevronLeft size={14} stroke={2} />
                Prev
              </Button>
              <Button
                size="sm"
                variant="primary"
                className="studio-transport-btn studio-transport-next"
                disabled={!has_slides}
                onClick={() => stepSlide('next')}
              >
                <span className="studio-transport-next-content" data-transport-intrinsic="true">
                  Next
                  <IconChevronRight size={14} stroke={2} />
                </span>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="studio-transport-btn"
                disabled={!has_slides}
                onClick={() => stepSlide('next-group')}
              >
                Next Group
                <IconChevronsRight size={14} stroke={2} />
              </Button>
              <IconButton
                size="sm"
                className="studio-preview-lock-btn"
                label="Output Lock (M2)"
                aria-pressed={output_locked}
                data-locked={String(output_locked)}
                variant={output_locked ? 'primary' : 'ghost'}
                onClick={() => toggleOutputLock()}
                icon={
                  output_locked ? (
                    <IconLock size={14} stroke={2} />
                  ) : (
                    <IconLockOpen size={14} stroke={2} />
                  )
                }
              />
            </div>

            <div className="studio-layer-clear-row" data-testid="preview-layer-clear-row">
              <div className="studio-layer-clear-header">
                <span className="studio-layer-clear-label">ACTIVE LAYERS</span>
                <span
                  className="studio-layer-clear-count studio-mono"
                  data-has-active={String(active_layer_count > 0)}
                >
                  {`${active_layer_count} active`}
                </span>
              </div>
              <div className="studio-layer-clear-track">
                {layer_buttons.map((layer) => (
                  <IconButton
                    key={layer.target}
                    size="sm"
                    className="studio-layer-tile"
                    label={layer.label}
                    data-active={String(layer.active)}
                    icon={layer.icon}
                    onClick={() => clearLayer(layer.target)}
                  />
                ))}
                <span className="studio-layer-sep" aria-hidden="true" />
                <IconButton
                  size="sm"
                  className="studio-layer-clear-all"
                  label="Clear All"
                  icon={<IconX size={14} stroke={2} />}
                  onClick={handleClearAll}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

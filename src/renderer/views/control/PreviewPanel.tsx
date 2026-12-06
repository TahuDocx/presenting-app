/**
 * renderer/views/control/PreviewPanel -- Right-top Live Preview 16:9 OutputView, show-state controls, and transport bar.
 * Layer: renderer/views/control  Rank: 5  (composes OutputView, views/ui/*, and output-store)
 * Invariant: Renders <OutputView muteMedia /> so Preview == Output; Clear All stays distinct from Clear show-state.
 */
import IconChevronLeft from '@tabler/icons-react/icons/IconChevronLeft';
import IconChevronRight from '@tabler/icons-react/icons/IconChevronRight';
import IconChevronsRight from '@tabler/icons-react/icons/IconChevronsRight';
import IconLock from '@tabler/icons-react/icons/IconLock';
import type { ShowState } from '../../../shared/types';
import { useOutputStore } from '../../model/stores/output-store';
import { OutputView } from '../../render/OutputView';
import { Badge, Button, IconButton } from '../ui';

const SHOW_STATE_BUTTONS: ReadonlyArray<{ state: ShowState; label: string }> = [
  { state: 'clear', label: 'Clear' },
  { state: 'black', label: 'Black' },
  { state: 'logo', label: 'Logo' }
];

/**
 * Render the Live Preview panel with 16:9 OutputView, show-state toggles, Clear All, and transport bar.
 * Side effect: updates OutputState via useOutputStore (broadcasting over IPC).
 */
export function PreviewPanel() {
  const output_state = useOutputStore((s) => s.outputState);
  const setOutput = useOutputStore((s) => s.setOutput);
  const resetOutput = useOutputStore((s) => s.resetOutput);

  const toggleShowState = (target_state: ShowState): void => {
    const next_state: ShowState = output_state.showState === target_state ? 'program' : target_state;
    setOutput({ showState: next_state });
  };

  return (
    <section className="studio-panel" data-testid="panel-preview" aria-label="Live Preview">
      <div className="studio-panel-header">
        <h2 className="studio-panel-title">LIVE PREVIEW</h2>
        <Badge tone={output_state.showState === 'program' ? 'accent' : 'neutral'}>OUTPUT</Badge>
      </div>

      <div className="studio-panel-body studio-preview-body">
        <div className="studio-preview-content">
          <div className="studio-preview-grid" data-testid="preview-transport">
            <div className="studio-preview-stage" data-testid="preview-stage">
              <OutputView state={output_state} muteMedia />
            </div>

            <div className="studio-preview-states" data-testid="preview-states">
              {SHOW_STATE_BUTTONS.map((item) => {
                const is_active = output_state.showState === item.state;
                return (
                  <Button
                    key={item.state}
                    size="sm"
                    variant={is_active ? 'primary' : 'secondary'}
                    aria-pressed={is_active}
                    onClick={() => toggleShowState(item.state)}
                  >
                    {item.label}
                  </Button>
                );
              })}
              <Button size="sm" variant="danger" onClick={() => resetOutput()}>
                Clear All
              </Button>
              <IconButton
                size="sm"
                className="studio-preview-lock-btn"
                label="Output Lock (M2)"
                disabled
                icon={<IconLock size={14} stroke={2} />}
              />
            </div>

            <div className="studio-transport-group" data-testid="preview-transport-group">
              <Button size="sm" variant="secondary" disabled>
                <IconChevronLeft size={14} stroke={2} />
                Prev
              </Button>
              <Button size="sm" variant="secondary" disabled>
                Next
                <IconChevronRight size={14} stroke={2} />
              </Button>
              <Button size="sm" variant="secondary" disabled>
                Next Group
                <IconChevronsRight size={14} stroke={2} />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

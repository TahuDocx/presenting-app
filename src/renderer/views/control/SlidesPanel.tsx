/**
 * renderer/views/control/SlidesPanel -- Center slide grid/list stage and shortcut status footer.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/* and control-store)
 * Invariant: Footer always renders [data-testid="last-shortcut"] for M0/M1 keyboard diagnostic verification.
 */
import IconLayoutGrid from '@tabler/icons-react/icons/IconLayoutGrid';
import { useControlStore } from '../../model/stores/control-store';
import { Badge, EmptyState, Tabs } from '../ui';
import type { TabItem } from '../ui';

const VIEW_MODE_TABS: TabItem[] = [
  { value: 'grid', label: 'Grid' },
  { value: 'list', label: 'List' }
];

/**
 * Render the center Slides panel with item title header, Grid/List switcher, empty state, and shortcut footer.
 */
export function SlidesPanel() {
  const view_mode = useControlStore((s) => s.viewMode);
  const status_message = useControlStore((s) => s.statusMessage);
  const last_shortcut = useControlStore((s) => s.lastShortcut);
  const setViewMode = useControlStore((s) => s.setViewMode);

  return (
    <section className="studio-panel" data-testid="panel-slides" aria-label="Slides">
      <div className="studio-panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-8)' }}>
          <h2 className="studio-panel-title">No item selected</h2>
          <Badge tone="neutral">Arrangement: --</Badge>
        </div>
        <Tabs
          items={VIEW_MODE_TABS}
          value={view_mode}
          onValueChange={(next_value) => setViewMode(next_value as 'grid' | 'list')}
          ariaLabel="Slides View Mode"
        />
      </div>

      <div className="studio-panel-body studio-panel-body--center">
        <EmptyState
          icon={<IconLayoutGrid size={24} stroke={1.75} />}
          title="Select a song or presentation"
          description="16:9 live slide thumbnails and section groups connect in M2 and M3."
        />
      </div>

      <div className="studio-panel-footer">
        <span>{status_message}</span>
        <span>
          Shortcut:{' '}
          <span className="studio-mono" data-testid="last-shortcut">
            {last_shortcut}
          </span>
        </span>
      </div>
    </section>
  );
}

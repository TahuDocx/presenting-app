/**
 * renderer/views/control/InspectorPanel -- Right-bottom switched single-panel Inspector (Groups | Metadata | Overlays).
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/* and control-store)
 * Invariant: Single-panel switched Radix Tabs with no duplicate jump list; monospace restricted to numeric values.
 */
import type { InspectorTabId } from '../../../shared/types';
import { useControlStore } from '../../model/stores/control-store';
import { Badge, Tabs } from '../ui';
import type { TabItem } from '../ui';

/**
 * Render the Right Inspector with single-panel switched Tabs for Groups, Metadata, and Overlays.
 */
export function InspectorPanel() {
  const inspector_tab = useControlStore((s) => s.inspectorTab);
  const setInspectorTab = useControlStore((s) => s.setInspectorTab);

  const tabs: TabItem[] = [
    {
      value: 'groups',
      label: 'Groups',
      content: (
        <div data-testid="inspector-panel-groups">
          <div className="studio-section-tags">
            <div className="studio-section-pill">
              <span className="studio-section-swatch studio-section-swatch--verse" />
              <span>Verse</span>
            </div>
            <div className="studio-section-pill">
              <span className="studio-section-swatch studio-section-swatch--chorus" />
              <span>Chorus</span>
            </div>
            <div className="studio-section-pill">
              <span className="studio-section-swatch studio-section-swatch--bridge" />
              <span>Bridge</span>
            </div>
          </div>
        </div>
      )
    },
    {
      value: 'metadata',
      label: 'Metadata',
      content: (
        <div className="studio-meta-grid" data-testid="inspector-panel-metadata">
          <span className="studio-meta-label">Title</span>
          <span className="studio-meta-value">No item selected</span>
          <span className="studio-meta-label">Author</span>
          <span className="studio-meta-value">--</span>
          <span className="studio-meta-label">Key</span>
          <span className="studio-meta-value">Key: G</span>
          <span className="studio-meta-label">CCLI</span>
          <span className="studio-meta-value studio-mono">--</span>
          <span className="studio-meta-label">Copyright</span>
          <span className="studio-meta-value">--</span>
        </div>
      )
    },
    {
      value: 'overlays',
      label: 'Overlays',
      content: (
        <div data-testid="inspector-panel-overlays">
          <div className="studio-overlay-row">
            <span>Lower-third message</span>
            <Badge tone="neutral">Off</Badge>
          </div>
          <div className="studio-overlay-row">
            <span>Countdown timer</span>
            <span className="studio-mono">05:00</span>
          </div>
          <div className="studio-overlay-row">
            <span>Ticker</span>
            <Badge tone="neutral">Idle</Badge>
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

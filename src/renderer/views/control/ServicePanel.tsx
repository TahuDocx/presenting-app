/**
 * renderer/views/control/ServicePanel -- Left-bottom service playlist panel.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*)
 * Invariant: Self-contained panel hosting service plan list and autosave status for M4/M5.
 */
import IconList from '@tabler/icons-react/icons/IconList';
import { Badge, EmptyState } from '../ui';

/**
 * Render the Service Plan panel with active playlist header, M4 empty state, and autosave footer.
 */
export function ServicePanel() {
  return (
    <section className="studio-panel" data-testid="panel-service" aria-label="Service Plan">
      <div className="studio-panel-header">
        <h2 className="studio-panel-title">SERVICE PLAN</h2>
        <Badge tone="neutral">Sunday Service</Badge>
      </div>

      <div className="studio-panel-body studio-panel-body--center">
        <EmptyState
          icon={<IconList size={24} stroke={1.75} />}
          title="Service plan empty"
          description="Ready for M4 Service Plan builder."
        />
      </div>

      <div className="studio-panel-footer">
        <span>Autosave ready</span>
        <span className="studio-mono">0 items</span>
      </div>
    </section>
  );
}

/**
 * renderer/views/control/PresentationsTab -- M9.1 Bottom Bin Presentations tab placeholder until M23.2 presentation storage lands.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui EmptyState only)
 * Invariant: Registered as its own PanelRegistry leaf so M23.2 replaces only this file's body.
 */
import IconPresentation from '@tabler/icons-react/icons/IconPresentation';
import { EmptyState } from '../ui';

/**
 * Render the Presentations tab empty state (decks, `+ Quick Slide`, and `+ New Presentation` arrive in M23.2).
 * Side effect: none.
 */
export function PresentationsTab() {
  return (
    <section
      className="studio-songs-tab studio-songs-empty"
      data-testid="bottom-panel-presentations"
      aria-label="Presentations"
    >
      <EmptyState
        icon={<IconPresentation size={24} stroke={1.75} />}
        title="No presentations yet"
        description="Sermon and announcement decks, Quick Slides, and New Presentation arrive in M23.2."
      />
    </section>
  );
}

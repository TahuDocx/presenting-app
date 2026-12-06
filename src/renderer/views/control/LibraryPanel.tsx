/**
 * renderer/views/control/LibraryPanel -- Left-top Songs and Presentations library panel.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/* and control-store)
 * Invariant: Uses TextInput with built-in dark ContextMenu and neutral filter Chips; ready for M3 song storage.
 */
import IconMusic from '@tabler/icons-react/icons/IconMusic';
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import type { LibraryFilterKind } from '../../../shared/types';
import { useControlStore } from '../../model/stores/control-store';
import { Chip, EmptyState, IconButton, TextInput } from '../ui';

const FILTER_OPTIONS: ReadonlyArray<{ id: LibraryFilterKind; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'song', label: 'Songs' },
  { id: 'presentation', label: 'Presentations' }
];

/**
 * Render the Libraries panel with search TextInput, All/Songs/Presentations Chips, and M3 empty state.
 */
export function LibraryPanel() {
  const library_search = useControlStore((s) => s.librarySearch);
  const library_filter = useControlStore((s) => s.libraryFilter);
  const setLibrarySearch = useControlStore((s) => s.setLibrarySearch);
  const setLibraryFilter = useControlStore((s) => s.setLibraryFilter);

  return (
    <section className="studio-panel" data-testid="panel-library" aria-label="Libraries">
      <div className="studio-panel-header">
        <h2 className="studio-panel-title">LIBRARIES</h2>
        <IconButton
          size="sm"
          label="New Song (available in M3)"
          disabled
          icon={<IconPlus size={16} stroke={2} />}
        />
      </div>

      <div className="studio-panel-subbar">
        <div style={{ width: '100%' }}>
          <TextInput
            value={library_search}
            onChange={(event) => setLibrarySearch(event.target.value)}
            placeholder="Search songs, presentations..."
            aria-label="Search songs and presentations"
            data-testid="library-search-input"
          />
        </div>
        {FILTER_OPTIONS.map((filter_option) => (
          <Chip
            key={filter_option.id}
            selected={library_filter === filter_option.id}
            onClick={() => setLibraryFilter(filter_option.id)}
          >
            {filter_option.label}
          </Chip>
        ))}
      </div>

      <div className="studio-panel-body studio-panel-body--center">
        <EmptyState
          icon={<IconMusic size={24} stroke={1.75} />}
          title="No library items yet"
          description="Song and presentation library loading connects here in M3."
        />
      </div>
    </section>
  );
}

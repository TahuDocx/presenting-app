/**
 * renderer/views/control/LibraryPanel -- Left-top Songs and Presentations library panel with OS .txt drop, ContextMenu, and delete confirmation.
 * Layer: renderer/views/control  Rank: 5  (composes ImportSongModal, views/ui/*, control/settings/toasts stores)
 * Invariant: Zero raw HTML controls; OS .txt drop prompts maxLinesPerSlide via ImportSongModal before writing disk; corrupt entries stay flagged.
 */
import IconAlertTriangle from '@tabler/icons-react/icons/IconAlertTriangle';
import IconCopy from '@tabler/icons-react/icons/IconCopy';
import IconEdit from '@tabler/icons-react/icons/IconEdit';
import IconFileImport from '@tabler/icons-react/icons/IconFileImport';
import IconFolder from '@tabler/icons-react/icons/IconFolder';
import IconMusic from '@tabler/icons-react/icons/IconMusic';
import IconPlayerPlay from '@tabler/icons-react/icons/IconPlayerPlay';
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import IconSearch from '@tabler/icons-react/icons/IconSearch';
import IconTrash from '@tabler/icons-react/icons/IconTrash';
import { useMemo, useState } from 'react';
import type { DragEvent, KeyboardEvent } from 'react';
import type { LibraryFilterKind, SongSummary } from '../../../shared/types';
import {
  clearServiceDragPayload,
  writeServiceDragPayload
} from '../../model/data/playlists';
import { useControlStore } from '../../model/stores/control-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { useToastsStore } from '../../model/stores/toasts-store';
import { Badge, Button, Chip, ContextMenu, EmptyState, IconButton, Modal, TextInput } from '../ui';
import type { ContextMenuEntry } from '../ui';
import { ImportSongModal } from './ImportSongModal';
import { NewSongModal } from './NewSongModal';
import { SongPropertiesModal } from './SongPropertiesModal';

const FILTER_OPTIONS: ReadonlyArray<{ id: LibraryFilterKind; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'song', label: 'Songs' },
  { id: 'presentation', label: 'Presentations' }
];

function stripTxtExtension(file_name: string): string {
  return file_name.replace(/\.txt$/i, '').trim();
}

function handleSongRowKeyDown(
  event: KeyboardEvent<HTMLDivElement>,
  slug: string,
  on_select: (slug: string) => void
): void {
  if (event.key === 'Enter') {
    event.preventDefault();
    on_select(slug);
  }
}

/**
 * Render the Libraries panel with search, All/Songs/Presentations filter chips, OS `.txt` drop zone,
 * clickable song list with dark ContextMenu, ImportSongModal, and confirmOnDelete modal.
 */
export function LibraryPanel() {
  const library_search = useControlStore((s) => s.librarySearch);
  const library_filter = useControlStore((s) => s.libraryFilter);
  const songs = useControlStore((s) => s.songs);
  const active_song_slug = useControlStore((s) => s.activeSongSlug);
  const setLibrarySearch = useControlStore((s) => s.setLibrarySearch);
  const setLibraryFilter = useControlStore((s) => s.setLibraryFilter);
  const selectSong = useControlStore((s) => s.selectSong);
  const openImportSongModal = useControlStore((s) => s.openImportSongModal);
  const openNewSongModal = useControlStore((s) => s.openNewSongModal);
  const openSongPropertiesModal = useControlStore((s) => s.openSongPropertiesModal);
  const duplicateSong = useControlStore((s) => s.duplicateSong);
  const deleteSong = useControlStore((s) => s.deleteSong);
  const revealSong = useControlStore((s) => s.revealSong);
  const addSongToService = useControlStore((s) => s.addSongToService);

  const confirm_on_delete = useSettingsStore((s) => s.library.confirmOnDelete);
  const pushToast = useToastsStore((s) => s.pushToast);

  const [drag_over, setDragOver] = useState(false);
  const [pending_delete_song, setPendingDeleteSong] = useState<SongSummary | null>(null);

  const filtered_songs = useMemo(() => {
    if (library_filter === 'presentation') {
      return [];
    }
    const query = library_search.trim().toLowerCase();
    if (!query) {
      return songs;
    }
    return songs.filter((song) => {
      const haystack = `${song.title} ${song.author ?? ''} ${song.key ?? ''} ${song.ccli ?? ''} ${song.tags.join(' ')} ${song.slug}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [songs, library_search, library_filter]);

  const handleDragOver = (event: DragEvent<HTMLElement>): void => {
    event.preventDefault();
    if (!drag_over) {
      setDragOver(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLElement>): void => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setDragOver(false);
  };

  const handleDrop = (event: DragEvent<HTMLElement>): void => {
    event.preventDefault();
    setDragOver(false);

    const files = Array.from(event.dataTransfer?.files ?? []);
    const txt_file = files.find((file) => file.name.toLowerCase().endsWith('.txt')) ?? files[0];
    if (!txt_file) {
      return;
    }
    if (!txt_file.name.toLowerCase().endsWith('.txt')) {
      pushToast({
        tone: 'warning',
        title: 'Unsupported drop file',
        detail: 'Drop a plain-text .txt lyrics file to import a song.'
      });
      return;
    }

    void txt_file
      .text()
      .then((text) => {
        openImportSongModal({
          lyricsText: text,
          titleFallback: stripTxtExtension(txt_file.name)
        });
      })
      .catch((err) => {
        useToastsStore.getState().reportError(err, 'Failed to read dropped .txt file');
      });
  };

  const requestDeleteSong = (song: SongSummary): void => {
    if (confirm_on_delete) {
      setPendingDeleteSong(song);
      return;
    }
    void deleteSong(song.slug);
  };

  const buildSongContextMenu = (song: SongSummary): ContextMenuEntry[] => [
    {
      id: `present-song-${song.slug}`,
      label: 'Present',
      icon: <IconPlayerPlay size={14} stroke={2} />,
      disabled: Boolean(song.corrupt),
      onSelect: () => {
        void selectSong(song.slug, { presentFirst: true });
      }
    },
    {
      id: `add-service-song-${song.slug}`,
      label: 'Add to Service',
      icon: <IconPlus size={14} stroke={2} />,
      disabled: Boolean(song.corrupt),
      onSelect: () => {
        void addSongToService(song);
      }
    },
    {
      id: `props-song-${song.slug}`,
      label: 'Edit Properties…',
      icon: <IconEdit size={14} stroke={2} />,
      disabled: Boolean(song.corrupt),
      onSelect: () => {
        void openSongPropertiesModal(song.slug);
      }
    },
    {
      id: `duplicate-song-${song.slug}`,
      label: 'Duplicate',
      icon: <IconCopy size={14} stroke={2} />,
      disabled: Boolean(song.corrupt),
      onSelect: () => {
        void duplicateSong(song.slug);
      }
    },
    {
      id: `reveal-song-${song.slug}`,
      label: 'Reveal in File Manager',
      icon: <IconFolder size={14} stroke={2} />,
      onSelect: () => {
        void revealSong(song.slug);
      }
    },
    { type: 'separator', id: `sep-song-${song.slug}` },
    {
      id: `delete-song-${song.slug}`,
      label: 'Delete…',
      icon: <IconTrash size={14} stroke={2} />,
      danger: true,
      onSelect: () => requestDeleteSong(song)
    }
  ];

  const renderLibraryBody = () => {
    if (library_filter === 'presentation') {
      return (
        <EmptyState
          icon={<IconMusic size={24} stroke={1.75} />}
          title="No presentations yet"
          description="Generic sermon and announcement decks arrive in M23.2."
        />
      );
    }

    if (songs.length === 0) {
      return (
        <EmptyState
          icon={<IconMusic size={24} stroke={1.75} />}
          title="No songs yet"
          description="Create a new song, paste lyrics, or drop a .txt file here to build your worship library."
          action={
            <div className="studio-empty-actions">
              <Button size="sm" variant="primary" onClick={() => openNewSongModal()}>
                New Song…
              </Button>
              <Button size="sm" variant="secondary" onClick={() => openImportSongModal()}>
                Import Song…
              </Button>
            </div>
          }
        />
      );
    }

    if (filtered_songs.length === 0) {
      return (
        <EmptyState
          icon={<IconMusic size={24} stroke={1.75} />}
          title={`No search results for "${library_search.trim()}"`}
          description="Check spelling or clear the search query."
          action={
            <Button size="sm" variant="secondary" onClick={() => setLibrarySearch('')}>
              Clear Search
            </Button>
          }
        />
      );
    }

    return (
      <div className="studio-library-list" data-testid="library-song-list">
        {filtered_songs.map((song) => {
          const is_active = active_song_slug === song.slug;
          const is_corrupt = Boolean(song.corrupt);

          return (
            <ContextMenu key={song.slug} items={buildSongContextMenu(song)}>
              <div
                className="studio-library-row"
                data-testid={`library-song-${song.slug}`}
                data-active={String(is_active)}
                data-corrupt={String(is_corrupt)}
                draggable={!is_corrupt}
                onDragStart={(event) => {
                  if (is_corrupt) {
                    event.preventDefault();
                    return;
                  }
                  writeServiceDragPayload(event.dataTransfer, {
                    source: 'song',
                    slug: song.slug
                  });
                }}
                onDragEnd={() => {
                  clearServiceDragPayload();
                }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  className="studio-library-row-trigger"
                  aria-pressed={is_active}
                  onClick={() => {
                    void selectSong(song.slug);
                  }}
                  onDoubleClick={() => {
                    void selectSong(song.slug, { presentFirst: true });
                  }}
                  onKeyDown={(event) =>
                    handleSongRowKeyDown(event, song.slug, (target_slug) => {
                      void selectSong(target_slug);
                    })
                  }
                >
                  <div className="studio-library-row-main">
                    <span className="studio-library-row-title">{song.title}</span>
                    <span className="studio-library-row-sub">
                      {song.corrupt ? 'Corrupt song file' : song.author ?? 'Unknown author'}
                    </span>
                  </div>
                  <div className="studio-library-row-meta">
                    {is_corrupt ? (
                      <Badge tone="warning">
                        <IconAlertTriangle size={12} stroke={2} />
                        Flagged
                      </Badge>
                    ) : (
                      <>
                        {song.key && <Badge tone="neutral">{song.key}</Badge>}
                        <span className="studio-library-row-count">{`${song.slideCount}s`}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </ContextMenu>
          );
        })}
      </div>
    );
  };

  const has_items = library_filter !== 'presentation' && filtered_songs.length > 0;

  return (
    <section
      className={drag_over ? 'studio-panel studio-drop-active' : 'studio-panel'}
      data-testid="panel-library"
      aria-label="Libraries"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="studio-panel-header">
        <h2 className="studio-panel-title">LIBRARIES</h2>
        <div className="studio-panel-header-actions">
          <IconButton
            size="sm"
            className="studio-header-icon-btn"
            label="New Song"
            onClick={() => openNewSongModal()}
            icon={<IconPlus size={14} stroke={2} />}
          />
          <IconButton
            size="sm"
            className="studio-header-icon-btn"
            label="Import Song"
            onClick={() => openImportSongModal()}
            icon={<IconFileImport size={14} stroke={2} />}
          />
        </div>
      </div>

      <div className="studio-panel-subbar">
        <div className="studio-search-wrap">
          <IconSearch size={14} stroke={2} className="studio-search-icon" aria-hidden="true" />
          <TextInput
            value={library_search}
            onChange={(event) => setLibrarySearch(event.target.value)}
            placeholder="Search songs, presentations..."
            aria-label="Search songs and presentations"
            data-testid="library-search-input"
          />
          <span className="studio-keycap studio-mono" aria-hidden="true">
            /
          </span>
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

      <div className={has_items ? 'studio-panel-body' : 'studio-panel-body studio-panel-body--center'}>
        {renderLibraryBody()}
      </div>

      <ImportSongModal />
      <NewSongModal />
      <SongPropertiesModal />

      <Modal
        open={pending_delete_song !== null}
        onOpenChange={(next_open) => {
          if (!next_open) {
            setPendingDeleteSong(null);
          }
        }}
        title="Delete Song"
        variant="danger"
        description={
          pending_delete_song
            ? `Permanently delete "${pending_delete_song.title}" (${pending_delete_song.slug}) from the library folder?`
            : undefined
        }
        footer={
          <>
            <Button size="sm" variant="secondary" onClick={() => setPendingDeleteSong(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                if (pending_delete_song) {
                  void deleteSong(pending_delete_song.slug);
                  setPendingDeleteSong(null);
                }
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="studio-meta-label">
          This removes the canonical lyrics.txt and song.json files from disk.
        </p>
      </Modal>
    </section>
  );
}

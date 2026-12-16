/**
 * renderer/views/control/SongsTab -- M9.1 Bottom Bin Songs tab: collections sidebar + wide song table with OS .txt drop, ContextMenu, and delete confirmation.
 * Layer: renderer/views/control  Rank: 5  (composes NewSongModal, SongPropertiesModal, views/ui/*, control/settings/toasts stores)
 * Invariant: Rows stay draggable into the Service Plan; OS .txt drop opens NewSongModal prefilled before writing disk; corrupt entries stay flagged.
 */
import IconAlertTriangle from '@tabler/icons-react/icons/IconAlertTriangle';
import IconCopy from '@tabler/icons-react/icons/IconCopy';
import IconEdit from '@tabler/icons-react/icons/IconEdit';
import IconFolder from '@tabler/icons-react/icons/IconFolder';
import IconMusic from '@tabler/icons-react/icons/IconMusic';
import IconPlayerPlay from '@tabler/icons-react/icons/IconPlayerPlay';
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import IconPresentation from '@tabler/icons-react/icons/IconPresentation';
import IconSearch from '@tabler/icons-react/icons/IconSearch';
import IconTrash from '@tabler/icons-react/icons/IconTrash';
import { useEffect, useMemo, useState } from 'react';
import type { DragEvent, KeyboardEvent } from 'react';
import type { SongSummary } from '../../../shared/types';
import {
  collectSongCollections,
  collectSongTags,
  filterSongs,
  formatLastUsed
} from '../../model/data/library-filters';
import type { LibrarySmartFilter } from '../../model/data/library-filters';
import { clearServiceDragPayload, writeServiceDragPayload } from '../../model/data/playlists';
import { searchLibraryIndex } from '../../model/data/songs';
import { useControlStore } from '../../model/stores/control-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { useToastsStore } from '../../model/stores/toasts-store';
import { Badge, Button, Chip, ContextMenu, EmptyState, Modal, TextInput } from '../ui';
import type { ContextMenuEntry } from '../ui';
import { NewSongModal } from './NewSongModal';
import { SongPropertiesModal } from './SongPropertiesModal';

const TABLE_COLUMNS = ['TITLE', 'AUTHOR', 'KEY', 'TAGS', 'SLIDES', 'LAST USED', 'ACTION'] as const;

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

function handleSidebarItemKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
  // Keep Space/arrows on the focused sidebar item from reaching the global slide shortcuts.
  if (event.key === ' ' || event.key === 'Enter') {
    event.stopPropagation();
  }
}

/**
 * Render Songs tab right-aligned BinTabBar header actions (`N songs` + `+ New Song`, FigCraft #4887).
 */
export function SongsTabHeaderActions() {
  const song_count = useControlStore((s) => s.songs.length);
  const openNewSongModal = useControlStore((s) => s.openNewSongModal);

  return (
    <>
      <span className="studio-songs-count">
        {`${song_count} ${song_count === 1 ? 'song' : 'songs'}`}
      </span>
      <Button
        size="sm"
        variant="primary"
        aria-label="New Song"
        onClick={() => openNewSongModal()}
      >
        + New Song
      </Button>
    </>
  );
}

/**
 * Render the Songs Bottom Bin tab: COLLECTIONS sidebar (All Songs, collections, Recent, Flagged), search + tag pills
 * toolbar, and the `TITLE · AUTHOR · KEY · TAGS · SLIDES · LAST USED · ACTION` table
 * with dark ContextMenu rows, OS `.txt` drop, NewSongModal, SongPropertiesModal, and the confirmOnDelete modal.
 * Side effect: row clicks select/present songs and the ACTION cell adds a song to the service via control-store.
 */
export function SongsTab() {
  const library_search = useControlStore((s) => s.librarySearch);
  const songs = useControlStore((s) => s.songs);
  const active_song_slug = useControlStore((s) => s.activeSongSlug);
  const setLibrarySearch = useControlStore((s) => s.setLibrarySearch);
  const selectSong = useControlStore((s) => s.selectSong);
  const openNewSongModal = useControlStore((s) => s.openNewSongModal);
  const openSongPropertiesModal = useControlStore((s) => s.openSongPropertiesModal);
  const openQuickEditModal = useControlStore((s) => s.openQuickEditModal);
  const convertSongToPresentation = useControlStore((s) => s.convertSongToPresentation);
  const duplicateSong = useControlStore((s) => s.duplicateSong);
  const deleteSong = useControlStore((s) => s.deleteSong);
  const revealSong = useControlStore((s) => s.revealSong);
  const addSongToService = useControlStore((s) => s.addSongToService);
  const library_smart_filter = useControlStore((s) => s.librarySmartFilter);
  const library_collection = useControlStore((s) => s.libraryCollection);
  const setLibrarySmartFilter = useControlStore((s) => s.setLibrarySmartFilter);
  const setLibraryCollection = useControlStore((s) => s.setLibraryCollection);
  const setSongCollections = useControlStore((s) => s.setSongCollections);

  const confirm_on_delete = useSettingsStore((s) => s.library.confirmOnDelete);
  const pushToast = useToastsStore((s) => s.pushToast);

  const [drag_over, setDragOver] = useState(false);
  const [pending_delete_song, setPendingDeleteSong] = useState<SongSummary | null>(null);
  const [pending_collection_song, setPendingCollectionSong] = useState<SongSummary | null>(null);
  const [new_collection_name, setNewCollectionName] = useState('');
  const [fts_slugs, setFtsSlugs] = useState<string[] | null>(null);

  useEffect(() => {
    const trimmed = library_search.trim();
    if (!trimmed) {
      setFtsSlugs(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void searchLibraryIndex(trimmed, 'song').then((result) => {
        if (cancelled) {
          return;
        }
        setFtsSlugs(result.ok ? result.data.songSlugs : null);
      });
    }, 50);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [library_search, songs]);

  const filtered_songs = useMemo(
    () =>
      filterSongs(songs, {
        smart: library_smart_filter,
        collection: library_collection,
        query: library_search,
        matchedSlugs: fts_slugs
      }),
    [songs, library_search, library_smart_filter, library_collection, fts_slugs]
  );

  const song_tags = useMemo(() => collectSongTags(songs), [songs]);
  const song_collections = useMemo(() => collectSongCollections(songs), [songs]);
  const now = new Date();

  const is_tag_or_all = library_smart_filter.kind === 'all' || library_smart_filter.kind === 'tag';
  const all_songs_selected = library_collection === null && is_tag_or_all;

  const isPillActive = (filter: LibrarySmartFilter): boolean =>
    library_smart_filter.kind === filter.kind &&
    (filter.kind !== 'tag' ||
      (library_smart_filter.kind === 'tag' &&
        library_smart_filter.tag.toLowerCase() === filter.tag.toLowerCase()));

  const selectAllSongs = (): void => {
    setLibrarySmartFilter({ kind: 'all' });
    setLibraryCollection(null);
  };

  const selectSmartList = (kind: 'recent' | 'flagged'): void => {
    setLibraryCollection(null);
    setLibrarySmartFilter({ kind });
  };

  const toggleCollectionFilter = (name: string, is_selected: boolean): void => {
    if (!is_tag_or_all) {
      setLibrarySmartFilter({ kind: 'all' });
    }
    setLibraryCollection(is_selected ? null : name);
  };

  const toggleSongCollection = (song: SongSummary, collection: string, checked: boolean): void => {
    const key = collection.toLowerCase();
    const next_collections = checked
      ? [...song.collections.filter((item) => item.toLowerCase() !== key), collection]
      : song.collections.filter((item) => item.toLowerCase() !== key);
    void setSongCollections(song.slug, next_collections);
  };

  const submitNewCollection = (): void => {
    const name = new_collection_name.trim();
    if (pending_collection_song && name) {
      toggleSongCollection(pending_collection_song, name, true);
    }
    setPendingCollectionSong(null);
    setNewCollectionName('');
  };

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
        openNewSongModal({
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
      id: `quick-edit-song-${song.slug}`,
      label: 'Quick Edit Lyrics…',
      icon: <IconEdit size={14} stroke={2} />,
      disabled: Boolean(song.corrupt),
      onSelect: () => {
        void openQuickEditModal(song.slug);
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
      type: 'submenu',
      id: `collections-song-${song.slug}`,
      label: 'Collections',
      icon: <IconFolder size={14} stroke={2} />,
      disabled: Boolean(song.corrupt),
      items: [
        ...song_collections.map((collection): ContextMenuEntry => ({
          type: 'checkbox',
          id: `collection-${song.slug}-${collection.name}`,
          label: collection.name,
          checked: song.collections.some(
            (item) => item.toLowerCase() === collection.name.toLowerCase()
          ),
          onCheckedChange: (checked) => toggleSongCollection(song, collection.name, checked)
        })),
        ...(song_collections.length > 0
          ? [{ type: 'separator', id: `collections-sep-${song.slug}` } as ContextMenuEntry]
          : []),
        {
          id: `collection-new-${song.slug}`,
          label: 'New Collection…',
          onSelect: () => {
            setNewCollectionName('');
            setPendingCollectionSong(song);
          }
        }
      ]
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
      id: `convert-pres-song-${song.slug}`,
      label: 'Convert to Presentation…',
      icon: <IconPresentation size={14} stroke={2} />,
      disabled: Boolean(song.corrupt),
      onSelect: () => {
        void convertSongToPresentation(song.slug);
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

  const renderEmptyBody = () => {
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
            </div>
          }
        />
      );
    }

    if (!library_search.trim()) {
      return (
        <EmptyState
          icon={<IconMusic size={24} stroke={1.75} />}
          title="No songs match this filter"
          description="Pick another filter or collection."
          action={
            <Button size="sm" variant="secondary" onClick={selectAllSongs}>
              Show All Songs
            </Button>
          }
        />
      );
    }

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
  };

  const renderSongRow = (song: SongSummary) => {
    const is_active = active_song_slug === song.slug;
    const is_corrupt = Boolean(song.corrupt);

    return (
      <ContextMenu key={song.slug} items={buildSongContextMenu(song)}>
        <div
          className="studio-songs-row"
          data-testid={`library-song-${song.slug}`}
          data-active={String(is_active)}
          data-corrupt={String(is_corrupt)}
          draggable={!is_corrupt}
          onDragStart={(event) => {
            if (is_corrupt) {
              event.preventDefault();
              return;
            }
            writeServiceDragPayload(event.dataTransfer, { source: 'song', slug: song.slug });
          }}
          onDragEnd={() => {
            clearServiceDragPayload();
          }}
        >
          <div
            role="button"
            tabIndex={0}
            aria-label={song.title}
            className="studio-songs-row-trigger"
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
            <span className="studio-songs-cell studio-songs-cell--title">{song.title}</span>
            <span className="studio-songs-cell studio-songs-cell--muted">
              {is_corrupt ? 'Corrupt song file' : (song.author ?? 'Unknown author')}
            </span>
            <span className="studio-songs-cell studio-mono">{song.key ?? ''}</span>
            <span className="studio-songs-cell studio-songs-cell--muted">
              {is_corrupt ? (
                <Badge tone="warning">
                  <IconAlertTriangle size={12} stroke={2} />
                  Flagged
                </Badge>
              ) : (
                song.tags.join(' · ')
              )}
            </span>
            <span className="studio-songs-cell studio-songs-cell--muted studio-mono">
              {is_corrupt ? '' : String(song.slideCount)}
            </span>
            <span className="studio-songs-cell studio-songs-cell--muted">
              {formatLastUsed(song.lastPresentedAt, now)}
            </span>
          </div>
          <div className="studio-songs-cell studio-songs-cell--action">
            <Button
              size="sm"
              variant="ghost"
              disabled={is_corrupt}
              aria-label={`Add ${song.title} to Service`}
              onClick={(event) => {
                event.stopPropagation();
                void addSongToService(song);
              }}
            >
              + Service
            </Button>
          </div>
        </div>
      </ContextMenu>
    );
  };

  return (
    <section
      className={drag_over ? 'studio-songs-tab studio-drop-active' : 'studio-songs-tab'}
      data-testid="bottom-panel-songs"
      aria-label="Songs"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="studio-media-layout">
        <nav className="studio-media-sidebar" aria-label="Song Collections">
          <div className="studio-media-sidebar-label">COLLECTIONS</div>
          <button
            type="button"
            className="studio-media-playlist-item"
            data-selected={String(all_songs_selected)}
            aria-pressed={all_songs_selected}
            onClick={selectAllSongs}
            onKeyDown={handleSidebarItemKeyDown}
          >
            <span>All Songs</span>
            <span className="studio-mono">{songs.length}</span>
          </button>
          {song_collections.map((collection) => {
            const is_selected = library_collection?.toLowerCase() === collection.name.toLowerCase();
            return (
              <button
                key={collection.name}
                type="button"
                className="studio-media-playlist-item"
                data-testid={`library-collection-${collection.name}`}
                data-selected={String(is_selected)}
                aria-pressed={is_selected}
                onClick={() => toggleCollectionFilter(collection.name, is_selected)}
                onKeyDown={handleSidebarItemKeyDown}
              >
                <span className="studio-songs-sidebar-name">{collection.name}</span>
                <span className="studio-mono">{collection.count}</span>
              </button>
            );
          })}
          {(['recent', 'flagged'] as const).map((kind) => {
            const is_selected = library_smart_filter.kind === kind;
            const flagged_count = songs.filter((item) => item.corrupt).length;
            return (
              <button
                key={kind}
                type="button"
                className="studio-media-playlist-item"
                data-testid={`library-smart-${kind}`}
                data-selected={String(is_selected)}
                aria-pressed={is_selected}
                onClick={() => selectSmartList(kind)}
                onKeyDown={handleSidebarItemKeyDown}
              >
                <span>{kind === 'recent' ? 'Recent' : 'Flagged'}</span>
                {kind === 'flagged' && flagged_count > 0 && (
                  <span className="studio-mono studio-media-outside-count">{flagged_count}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="studio-songs-main">
          <div className="studio-songs-toolbar">
            <div className="studio-search-wrap studio-songs-search">
              <IconSearch size={14} stroke={2} className="studio-search-icon" aria-hidden="true" />
              <TextInput
                value={library_search}
                onChange={(event) => setLibrarySearch(event.target.value)}
                placeholder="Search songs, lyrics, author, CCLI..."
                aria-label="Search songs"
                data-testid="library-search-input"
              />
              <span className="studio-keycap studio-mono" aria-hidden="true">
                /
              </span>
            </div>
            <div className="studio-library-smart-filters" data-testid="library-smart-filters">
              <Chip
                selected={library_smart_filter.kind === 'all'}
                onClick={() => setLibrarySmartFilter({ kind: 'all' })}
              >
                All
              </Chip>
              {song_tags.map((tag) => (
                <Chip
                  key={`tag-${tag}`}
                  selected={isPillActive({ kind: 'tag', tag })}
                  onClick={() => setLibrarySmartFilter({ kind: 'tag', tag })}
                >
                  {tag}
                </Chip>
              ))}
            </div>
          </div>

          {filtered_songs.length === 0 ? (
            <div className="studio-songs-empty">{renderEmptyBody()}</div>
          ) : (
            <div className="studio-songs-table" role="table" aria-label="Songs">
              <div className="studio-songs-row studio-songs-row--header" role="row">
                {TABLE_COLUMNS.map((column) => (
                  <span key={column} className="studio-songs-cell" role="columnheader">
                    {column}
                  </span>
                ))}
              </div>
              <div className="studio-songs-body" data-testid="library-song-list">
                {filtered_songs.map(renderSongRow)}
              </div>
            </div>
          )}
        </div>
      </div>

      <NewSongModal />
      <SongPropertiesModal />

      <Modal
        open={pending_collection_song !== null}
        onOpenChange={(next_open) => {
          if (!next_open) {
            setPendingCollectionSong(null);
          }
        }}
        title="New Collection"
        description={
          pending_collection_song
            ? `Add "${pending_collection_song.title}" to a new collection.`
            : undefined
        }
        footer={
          <>
            <Button size="sm" variant="secondary" onClick={() => setPendingCollectionSong(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!new_collection_name.trim()}
              onClick={submitNewCollection}
            >
              Create
            </Button>
          </>
        }
      >
        <TextInput
          value={new_collection_name}
          onChange={(event) => setNewCollectionName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              submitNewCollection();
            }
          }}
          placeholder="Collection name"
          aria-label="Collection name"
          autoFocus
        />
      </Modal>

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

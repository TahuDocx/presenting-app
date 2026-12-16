/**
 * renderer/views/control/PresentationsTab -- FigCraft #7178/#7321/#5333 Bottom Bin Presentations tab with Collections sidebar, 16:9 deck grid/list, and BinTabBar actions.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, model/data/{presentations,playlists,library-filters}, and control/settings stores)
 * Invariant: Decks are draggable into ServicePanel; Delete obeys settings.library.confirmOnDelete; every card/row uses dark ContextMenu.
 */
import IconAlertTriangle from '@tabler/icons-react/icons/IconAlertTriangle';
import IconCopy from '@tabler/icons-react/icons/IconCopy';
import IconEdit from '@tabler/icons-react/icons/IconEdit';
import IconFolder from '@tabler/icons-react/icons/IconFolder';
import IconPlayerPlay from '@tabler/icons-react/icons/IconPlayerPlay';
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import IconPresentation from '@tabler/icons-react/icons/IconPresentation';
import IconSearch from '@tabler/icons-react/icons/IconSearch';
import IconTrash from '@tabler/icons-react/icons/IconTrash';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { PresentationSummary } from '../../../shared/types';
import { formatLastUsed } from '../../model/data/library-filters';
import { clearServiceDragPayload, writeServiceDragPayload } from '../../model/data/playlists';
import {
  collectPresentationCollections,
  collectPresentationTags,
  filterPresentations
} from '../../model/data/presentations';
import { searchLibraryIndex } from '../../model/data/songs';
import { useControlStore } from '../../model/stores/control-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { Badge, Button, Chip, ContextMenu, EmptyState, Modal, Tabs, TextInput } from '../ui';
import type { ContextMenuEntry, TabItem } from '../ui';

const DECK_VIEW_TABS: TabItem[] = [
  { value: 'grid', label: 'Grid' },
  { value: 'list', label: 'List' }
];

const LIST_COLUMNS = ['TITLE', 'COLLECTION', 'TAGS', 'SLIDES', 'UPDATED', 'ACTION'] as const;

const CARD_GRADIENTS = [
  'linear-gradient(135deg, #17274D 0%, #0E172E 100%)',
  'linear-gradient(135deg, #4B3314 0%, #1F150B 100%)',
  'linear-gradient(135deg, #4A192D 0%, #1F0B14 100%)',
  'linear-gradient(135deg, #133B34 0%, #0A1D1B 100%)',
  'linear-gradient(135deg, #321C4A 0%, #160D24 100%)'
];

function pickDeckGradient(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return CARD_GRADIENTS[hash % CARD_GRADIENTS.length];
}

/**
 * Render Presentations tab right-aligned BinTabBar header actions (`N decks`, `+ Quick Slide`, `+ New Presentation`, FigCraft #7178/#5333).
 */
export function PresentationsTabHeaderActions() {
  const deck_count = useControlStore((s) => s.presentations.length);
  const read_only = useControlStore((s) => s.libraryLock.readOnly);
  const openQuickSlideModal = useControlStore((s) => s.openQuickSlideModal);
  const openNewPresentationModal = useControlStore((s) => s.openNewPresentationModal);

  return (
    <>
      <span className="studio-songs-count">
        {`${deck_count} ${deck_count === 1 ? 'deck' : 'decks'}`}
      </span>
      <Button
        size="sm"
        variant="secondary"
        data-testid="presentations-quick-slide-btn"
        onClick={openQuickSlideModal}
      >
        <IconPlus size={13} stroke={2} />
        Quick Slide
      </Button>
      <Button
        size="sm"
        variant="primary"
        data-testid="presentations-new-btn"
        disabled={read_only}
        onClick={openNewPresentationModal}
      >
        <IconPlus size={13} stroke={2} />
        New Presentation
      </Button>
    </>
  );
}

/**
 * Render the Bottom Bin Presentations tab matching FigCraft #7178 (Grid) & #7321 (List):
 * full-height `COLLECTIONS` sidebar, search + tag chips + `Grid | List` toolbar, and 16:9 deck cards or dense table.
 */
export function PresentationsTab() {
  const presentations = useControlStore((s) => s.presentations);
  const active_presentation_slug = useControlStore((s) => s.activePresentationSlug);
  const live_slide = useControlStore((s) => s.liveSlide);
  const read_only = useControlStore((s) => s.libraryLock.readOnly);
  const selectPresentation = useControlStore((s) => s.selectPresentation);
  const addPresentationToService = useControlStore((s) => s.addPresentationToService);
  const duplicatePresentation = useControlStore((s) => s.duplicatePresentation);
  const deletePresentation = useControlStore((s) => s.deletePresentation);
  const setPresentationCollections = useControlStore((s) => s.setPresentationCollections);
  const revealPresentation = useControlStore((s) => s.revealPresentation);
  const openNewPresentationModal = useControlStore((s) => s.openNewPresentationModal);
  const openSlideEditor = useControlStore((s) => s.openSlideEditor);

  const confirm_on_delete = useSettingsStore((s) => s.library.confirmOnDelete);

  const [selected_collection, setSelectedCollection] = useState<string | null>(null);
  const [custom_collections, setCustomCollections] = useState<string[]>([]);
  const [selected_tag, setSelectedTag] = useState<string | null>(null);
  const [search_query, setSearchQuery] = useState('');
  const [view_mode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [pending_delete, setPendingDelete] = useState<PresentationSummary | null>(null);
  const [pending_collection_deck, setPendingCollectionDeck] =
    useState<PresentationSummary | null>(null);
  const [new_collection_open, setNewCollectionOpen] = useState(false);
  const [new_collection_name, setNewCollectionName] = useState('');
  const [fts_slugs, setFtsSlugs] = useState<string[] | null>(null);

  useEffect(() => {
    const trimmed = search_query.trim();
    if (!trimmed) {
      setFtsSlugs(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void searchLibraryIndex(trimmed, 'presentation').then((result) => {
        if (cancelled) {
          return;
        }
        setFtsSlugs(result.ok ? result.data.presentationSlugs : null);
      });
    }, 50);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search_query, presentations]);

  const tags = useMemo(() => collectPresentationTags(presentations), [presentations]);
  const collections = useMemo(() => {
    const base = collectPresentationCollections(presentations);
    const seen = new Set(base.map((col) => col.name.toLowerCase()));
    const merged = [...base];
    for (const custom of custom_collections) {
      if (!seen.has(custom.toLowerCase())) {
        seen.add(custom.toLowerCase());
        merged.push({ name: custom, count: 0 });
      }
    }
    return merged;
  }, [presentations, custom_collections]);

  const visible_decks = useMemo(
    () =>
      filterPresentations(presentations, {
        collection: selected_collection,
        tag: selected_tag,
        search: search_query,
        matchedSlugs: fts_slugs
      }),
    [presentations, selected_collection, selected_tag, search_query, fts_slugs]
  );

  const now = new Date();

  const requestDelete = (deck: PresentationSummary): void => {
    if (confirm_on_delete) {
      setPendingDelete(deck);
      return;
    }
    void deletePresentation(deck.slug);
  };

  const toggleDeckCollection = (
    deck: PresentationSummary,
    collection_name: string,
    checked: boolean
  ): void => {
    const next_cols = checked
      ? Array.from(new Set([...deck.collections, collection_name]))
      : deck.collections.filter((col) => col.toLowerCase() !== collection_name.toLowerCase());
    void setPresentationCollections(deck.slug, next_cols);
  };

  const handleNewCollectionSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = new_collection_name.trim();
    if (!trimmed) {
      return;
    }
    if (pending_collection_deck) {
      toggleDeckCollection(pending_collection_deck, trimmed, true);
    } else {
      setCustomCollections((prev) =>
        prev.some((col) => col.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed]
      );
      setSelectedCollection(trimmed);
    }
    setPendingCollectionDeck(null);
    setNewCollectionOpen(false);
    setNewCollectionName('');
  };

  const buildDeckContextMenu = (deck: PresentationSummary): ContextMenuEntry[] => [
    {
      id: `pres-present-${deck.slug}`,
      label: 'Present',
      icon: <IconPlayerPlay size={14} stroke={2} />,
      disabled: Boolean(deck.corrupt),
      onSelect: () => {
        void selectPresentation(deck.slug, { presentFirst: true });
      }
    },
    {
      id: `pres-add-service-${deck.slug}`,
      label: 'Add to Service',
      icon: <IconPlus size={14} stroke={2} />,
      disabled: Boolean(deck.corrupt),
      onSelect: () => {
        void addPresentationToService(deck);
      }
    },
    {
      id: `pres-open-editor-${deck.slug}`,
      label: 'Open in Slide Editor',
      icon: <IconEdit size={14} stroke={2} />,
      disabled: Boolean(deck.corrupt),
      onSelect: () => {
        void openSlideEditor({ presentationSlug: deck.slug });
      }
    },
    {
      type: 'submenu',
      id: `pres-collections-${deck.slug}`,
      label: 'Collections',
      icon: <IconFolder size={14} stroke={2} />,
      disabled: Boolean(deck.corrupt) || read_only,
      items: [
        ...collections.map(
          (col): ContextMenuEntry => ({
            type: 'checkbox',
            id: `pres-col-${deck.slug}-${col.name}`,
            label: col.name,
            checked: deck.collections.some((c) => c.toLowerCase() === col.name.toLowerCase()),
            onCheckedChange: (checked) => toggleDeckCollection(deck, col.name, checked)
          })
        ),
        ...(collections.length > 0
          ? [{ type: 'separator', id: `pres-col-sep-${deck.slug}` } as ContextMenuEntry]
          : []),
        {
          id: `pres-col-new-${deck.slug}`,
          label: 'New Collection…',
          onSelect: () => {
            setNewCollectionName('');
            setPendingCollectionDeck(deck);
            setNewCollectionOpen(true);
          }
        }
      ]
    },
    {
      id: `pres-duplicate-${deck.slug}`,
      label: 'Duplicate',
      icon: <IconCopy size={14} stroke={2} />,
      disabled: Boolean(deck.corrupt) || read_only,
      onSelect: () => {
        void duplicatePresentation(deck.slug);
      }
    },
    {
      id: `pres-reveal-${deck.slug}`,
      label: 'Reveal in File Manager',
      icon: <IconFolder size={14} stroke={2} />,
      onSelect: () => {
        void revealPresentation(deck.slug);
      }
    },
    { type: 'separator', id: `pres-sep-${deck.slug}` },
    {
      id: `pres-delete-${deck.slug}`,
      label: 'Delete…',
      icon: <IconTrash size={14} stroke={2} />,
      danger: true,
      disabled: read_only,
      onSelect: () => requestDelete(deck)
    }
  ];

  return (
    <section
      className="studio-songs-tab"
      data-testid="bottom-panel-presentations"
      aria-label="Presentations"
    >
      <div className="studio-media-layout">
        <nav className="studio-media-sidebar" aria-label="Presentation Collections">
          <div className="studio-media-sidebar-label">COLLECTIONS</div>
          <button
            type="button"
            className="studio-media-playlist-item"
            data-selected={String(selected_collection === null)}
            aria-pressed={selected_collection === null}
            onClick={() => setSelectedCollection(null)}
          >
            <span>All Decks</span>
            <span className="studio-mono">{presentations.length}</span>
          </button>

          {collections.map((col) => {
            const is_selected = selected_collection === col.name;
            return (
              <button
                key={col.name}
                type="button"
                className="studio-media-playlist-item"
                data-selected={String(is_selected)}
                aria-pressed={is_selected}
                onClick={() => setSelectedCollection((prev) => (prev === col.name ? null : col.name))}
              >
                <span className="studio-songs-sidebar-name">{col.name}</span>
                <span className="studio-mono">{col.count}</span>
              </button>
            );
          })}

          <button
            type="button"
            className="studio-media-playlist-item studio-media-playlist-add"
            disabled={read_only}
            onClick={() => {
              setPendingCollectionDeck(null);
              setNewCollectionName('');
              setNewCollectionOpen(true);
            }}
          >
            <IconPlus size={12} stroke={2} />
            <span>Collection</span>
          </button>
        </nav>

        <div className="studio-songs-main">
          <div className="studio-pres-toolbar">
            <div className="studio-search-wrap studio-pres-search">
              <IconSearch size={14} stroke={2} className="studio-search-icon" aria-hidden="true" />
              <TextInput
                aria-label="Search presentations"
                data-testid="presentations-search-input"
                placeholder="Search presentations & slides…"
                value={search_query}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
              <span className="studio-keycap studio-mono" aria-hidden="true">
                /
              </span>
            </div>

            <div className="studio-pres-tags" role="group" aria-label="Presentation tags">
              <Chip selected={selected_tag === null} onClick={() => setSelectedTag(null)}>
                All
              </Chip>
              {tags.map((tag) => (
                <Chip
                  key={tag}
                  selected={selected_tag === tag}
                  onClick={() => setSelectedTag((prev) => (prev === tag ? null : tag))}
                >
                  {tag}
                </Chip>
              ))}
            </div>

            <Tabs
              className="studio-view-mode-tabs"
              items={DECK_VIEW_TABS}
              value={view_mode}
              onValueChange={(val) => setViewMode(val as 'grid' | 'list')}
              variant="pill"
              ariaLabel="Presentations View Mode"
            />
          </div>

          <div className="studio-pres-body">
            {visible_decks.length === 0 ? (
              <div className="studio-songs-empty">
                <EmptyState
                  icon={<IconPresentation size={24} stroke={1.75} />}
                  title={
                    presentations.length === 0
                      ? 'No presentations yet'
                      : 'No presentations match this filter'
                  }
                  description={
                    presentations.length === 0
                      ? 'Create sermon, announcement, or liturgy decks, or fire an instant Quick Slide (Ctrl+Shift+T).'
                      : 'Try clearing the search query or selected collection/tag.'
                  }
                  action={
                    presentations.length === 0 ? (
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={read_only}
                        onClick={openNewPresentationModal}
                      >
                        + New Presentation
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : view_mode === 'grid' ? (
              <div className="studio-pres-grid" data-testid="presentations-grid">
                {visible_decks.map((deck) => {
                  const is_live = live_slide?.deckId === `presentation:${deck.slug}`;
                  const is_selected = active_presentation_slug === deck.slug && !is_live;
                  const preview_heading = deck.previewLines?.[0] ?? deck.title;
                  const preview_sub = deck.previewLines?.[1] ?? '';
                  const meta_parts = [deck.collections[0], deck.tags[0]].filter(Boolean);
                  const subtitle_text = meta_parts.length > 0 ? meta_parts.join(' · ') : 'Deck';

                  return (
                    <ContextMenu key={deck.slug} items={buildDeckContextMenu(deck)}>
                      <div
                        role="button"
                        tabIndex={0}
                        draggable={!deck.corrupt}
                        className="studio-pres-card"
                        data-testid={`presentation-card-${deck.slug}`}
                        data-selected={String(is_selected)}
                        data-live={String(is_live)}
                        onClick={() => {
                          if (!deck.corrupt) {
                            void selectPresentation(deck.slug);
                          }
                        }}
                        onDoubleClick={() => {
                          if (!deck.corrupt) {
                            void selectPresentation(deck.slug, { presentFirst: true });
                          }
                        }}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && !deck.corrupt) {
                            e.preventDefault();
                            void selectPresentation(deck.slug);
                          }
                        }}
                        onDragStart={(e) => {
                          if (deck.corrupt) {
                            return;
                          }
                          writeServiceDragPayload(e.dataTransfer, {
                            source: 'presentation',
                            slug: deck.slug
                          });
                        }}
                        onDragEnd={() => {
                          clearServiceDragPayload();
                        }}
                      >
                        <div
                          className="studio-pres-thumb"
                          style={{ background: pickDeckGradient(deck.slug) }}
                        >
                          <div className="studio-pres-thumb-badges">
                            {is_live ? (
                              <Badge tone="accent" className="studio-live-badge">
                                LIVE
                              </Badge>
                            ) : (
                              <span />
                            )}
                            {deck.corrupt ? (
                              <Badge tone="danger">
                                <IconAlertTriangle size={11} stroke={2} />
                                Corrupt
                              </Badge>
                            ) : (
                              <span className="studio-pres-count-pill studio-mono">
                                {`${deck.slideCount} ${deck.slideCount === 1 ? 'slide' : 'slides'}`}
                              </span>
                            )}
                          </div>

                          <div className="studio-pres-thumb-center">
                            <div className="studio-pres-thumb-title">{preview_heading}</div>
                            {preview_sub && (
                              <div className="studio-pres-thumb-sub">{preview_sub}</div>
                            )}
                          </div>
                        </div>

                        <div className="studio-pres-card-footer">
                          <div className="studio-pres-card-meta">
                            <span className="studio-pres-card-title" title={deck.title}>
                              {deck.title}
                            </span>
                            <span className="studio-pres-card-sub" title={subtitle_text}>
                              {subtitle_text}
                            </span>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="studio-pres-add-btn"
                            aria-label={`Add ${deck.title} to Service`}
                            disabled={Boolean(deck.corrupt)}
                            onClick={(e) => {
                              e.stopPropagation();
                              void addPresentationToService(deck);
                            }}
                          >
                            + Service
                          </Button>
                        </div>
                      </div>
                    </ContextMenu>
                  );
                })}
              </div>
            ) : (
              <div className="studio-pres-table" role="table" aria-label="Presentations">
                <div className="studio-pres-list-row studio-pres-list-row--header" role="row">
                  {LIST_COLUMNS.map((col) => (
                    <span key={col} className="studio-songs-cell" role="columnheader">
                      {col}
                    </span>
                  ))}
                </div>
                <div className="studio-pres-list" data-testid="presentations-list">
                  {visible_decks.map((deck) => {
                    const is_live = live_slide?.deckId === `presentation:${deck.slug}`;
                    const is_selected = active_presentation_slug === deck.slug && !is_live;
                    return (
                      <ContextMenu key={deck.slug} items={buildDeckContextMenu(deck)}>
                        <div
                          role="button"
                          tabIndex={0}
                          draggable={!deck.corrupt}
                          className="studio-pres-list-row"
                          data-testid={`presentation-card-${deck.slug}`}
                          data-selected={String(is_selected)}
                          data-live={String(is_live)}
                          onClick={() => {
                            if (!deck.corrupt) {
                              void selectPresentation(deck.slug);
                            }
                          }}
                          onDoubleClick={() => {
                            if (!deck.corrupt) {
                              void selectPresentation(deck.slug, { presentFirst: true });
                            }
                          }}
                          onKeyDown={(e) => {
                            if ((e.key === 'Enter' || e.key === ' ') && !deck.corrupt) {
                              e.preventDefault();
                              void selectPresentation(deck.slug);
                            }
                          }}
                          onDragStart={(e) => {
                            if (deck.corrupt) {
                              return;
                            }
                            writeServiceDragPayload(e.dataTransfer, {
                              source: 'presentation',
                              slug: deck.slug
                            });
                          }}
                          onDragEnd={() => {
                            clearServiceDragPayload();
                          }}
                        >
                          <span className="studio-pres-list-title-cell">
                            <span
                              className="studio-pres-list-swatch"
                              style={{ background: pickDeckGradient(deck.slug) }}
                              aria-hidden="true"
                            />
                            <span className="studio-pres-card-title">{deck.title}</span>
                          </span>
                          <span className="studio-songs-cell studio-songs-cell--muted">
                            {deck.collections.join(', ') || '—'}
                          </span>
                          <span className="studio-songs-cell studio-songs-cell--muted">
                            {deck.tags.join(' · ') || '—'}
                          </span>
                          <span className="studio-songs-cell studio-songs-cell--muted studio-mono">
                            {deck.corrupt ? '' : String(deck.slideCount)}
                          </span>
                          <span className="studio-songs-cell studio-songs-cell--muted">
                            {formatLastUsed(deck.updatedAt, now)}
                          </span>
                          <div className="studio-songs-cell studio-songs-cell--action">
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Add ${deck.title} to Service`}
                              disabled={Boolean(deck.corrupt)}
                              onClick={(e) => {
                                e.stopPropagation();
                                void addPresentationToService(deck);
                              }}
                            >
                              + Service
                            </Button>
                          </div>
                        </div>
                      </ContextMenu>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal
        open={pending_delete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDelete(null);
          }
        }}
        title="Delete Presentation"
        variant="danger"
        description={
          pending_delete
            ? `Permanently delete "${pending_delete.title}" from the presentations folder?`
            : undefined
        }
        footer={
          <>
            <Button size="sm" variant="secondary" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                if (pending_delete) {
                  void deletePresentation(pending_delete.slug);
                }
                setPendingDelete(null);
              }}
            >
              Delete Presentation
            </Button>
          </>
        }
      >
        <p className="studio-meta-label">This removes the deck folder from disk.</p>
      </Modal>

      <Modal
        open={new_collection_open}
        onOpenChange={(open) => {
          if (!open) {
            setNewCollectionOpen(false);
            setPendingCollectionDeck(null);
          }
        }}
        title="New Presentation Collection"
        footer={
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setNewCollectionOpen(false);
                setPendingCollectionDeck(null);
              }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="primary"
              type="submit"
              form="studio-new-pres-collection-form"
            >
              Add Collection
            </Button>
          </>
        }
      >
        <form id="studio-new-pres-collection-form" onSubmit={handleNewCollectionSubmit}>
          <TextInput
            label="Collection Name"
            value={new_collection_name}
            onChange={(e) => setNewCollectionName(e.target.value)}
            placeholder="e.g. Sermons, Announcements"
            autoFocus
          />
        </form>
      </Modal>
    </section>
  );
}

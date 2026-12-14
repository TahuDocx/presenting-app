/**
 * renderer/views/control/SlidesGrid -- Responsive 16:9 slide thumbnail grid and compact list renderer with ContextMenu and per-slide Media drop targets.
 * Layer: renderer/views/control  Rank: 4  (composes OutputView, group-colors, views/ui/*; never imports stores)
 * Invariant: Card headers use a 4px --section-* top strip + neutral --bg-surface header so the amber LIVE ring pops clearly.
 */
import IconCopy from '@tabler/icons-react/icons/IconCopy';
import IconEdit from '@tabler/icons-react/icons/IconEdit';
import IconLayoutGrid from '@tabler/icons-react/icons/IconLayoutGrid';
import IconPhoto from '@tabler/icons-react/icons/IconPhoto';
import IconPhotoOff from '@tabler/icons-react/icons/IconPhotoOff';
import IconPlayerPlay from '@tabler/icons-react/icons/IconPlayerPlay';
import IconPresentation from '@tabler/icons-react/icons/IconPresentation';
import IconTag from '@tabler/icons-react/icons/IconTag';
import IconTrash from '@tabler/icons-react/icons/IconTrash';
import { useState } from 'react';
import type { DragEvent, KeyboardEvent } from 'react';
import { slideBackgroundKey } from '../../../shared/lyrics';
import type {
  BackgroundSpec,
  DeckItem,
  MediaItem,
  OutputState,
  SectionTypeDef,
  Template
} from '../../../shared/types';
import { extractSlideBackground } from '../../../shared/types';
import { readServiceDragPayload } from '../../model/data/playlists';
import { OutputView } from '../../render/OutputView';
import { buildFlatDeckSlides, getSectionColorVar } from '../../render/group-colors';
import type { FlatDeckSlide } from '../../render/group-colors';
import { Badge, ContextMenu, EmptyState } from '../ui';
import type { ContextMenuEntry } from '../ui';

export interface SlidesGridProps {
  deck: DeckItem | null;
  activeSlideIndex: number | null;
  selectedSlideIndex: number | null;
  viewMode: 'grid' | 'list';
  sectionTypes: readonly SectionTypeDef[];
  template: Template;
  emptyBackground: BackgroundSpec | null;
  isSongDeck?: boolean;
  mediaItems?: readonly MediaItem[];
  onPresentSlide: (index: number) => void;
  onDoubleClickSlide?: (index: number) => void;
  onDuplicateSlide: (slide_id: string) => void;
  onChangeSectionType: (section_id: string, type_id: string) => void;
  onDeleteSlide: (slide_id: string) => void;
  onQuickEditSong?: () => void;
  onOpenInSlideEditor?: (slide_id: string) => void;
  onConvertSongToPresentation?: () => void;
  onAssignSlideBackground?: (slide_key: string, media_item: MediaItem) => void;
  onClearSlideBackground?: (slide_key: string) => void;
}

interface SlideSectionGroup {
  groupIndex: number;
  sectionId: string;
  sectionLabel: string;
  sectionType: string;
  slides: FlatDeckSlide[];
}

function groupFlatSlidesBySection(flat_slides: readonly FlatDeckSlide[]): SlideSectionGroup[] {
  const groups: SlideSectionGroup[] = [];
  for (const flat of flat_slides) {
    const last_group = groups[groups.length - 1];
    if (last_group && last_group.sectionId === flat.sectionId) {
      last_group.slides.push(flat);
    } else {
      groups.push({
        groupIndex: groups.length,
        sectionId: flat.sectionId,
        sectionLabel: flat.sectionLabel,
        sectionType: flat.sectionType,
        slides: [flat]
      });
    }
  }
  return groups;
}

function buildThumbnailOutputState(flat: FlatDeckSlide, template: Template): OutputState {
  const slide_bg = extractSlideBackground(flat.content, template);
  return {
    showState: 'program',
    background: slide_bg,
    backgroundSource: slide_bg ? 'slide' : null,
    emptyBackground: null,
    backgroundPriority: 'slide',
    content: flat.content,
    audio: {
      src: null,
      status: 'idle',
      volume: 1
    },
    template,
    timers: [],
    cleared: {
      bg: false,
      content: false,
      message: false,
      overlay: false,
      audio: false
    },
    rev: 0
  };
}

function formatSlideIndex(flat_index: number): string {
  return String(flat_index + 1).padStart(2, '0');
}

function handleCardKeyDown(
  event: KeyboardEvent<HTMLDivElement>,
  flat_index: number,
  on_present_slide: (index: number) => void
): void {
  if (event.key === 'Enter') {
    event.preventDefault();
    on_present_slide(flat_index);
  }
}

/**
 * Render a responsive 16:9 Grid or compact List of deck slides with thin section color strips and per-slide ContextMenus.
 */
export function SlidesGrid({
  deck,
  activeSlideIndex,
  selectedSlideIndex,
  viewMode,
  sectionTypes,
  template,
  isSongDeck = false,
  mediaItems = [],
  onPresentSlide,
  onDoubleClickSlide,
  onDuplicateSlide,
  onChangeSectionType,
  onDeleteSlide,
  onQuickEditSong,
  onOpenInSlideEditor,
  onConvertSongToPresentation,
  onAssignSlideBackground,
  onClearSlideBackground
}: SlidesGridProps) {
  const [drop_target_index, setDropTargetIndex] = useState<number | null>(null);
  const flat_slides = buildFlatDeckSlides(deck);
  const visual_media = mediaItems.filter(
    (item) => (item.kind === 'image' || item.kind === 'video') && !item.missingOnDisk
  );

  if (flat_slides.length === 0) {
    return (
      <EmptyState
        icon={<IconLayoutGrid size={24} stroke={1.75} />}
        title="Select a song or presentation"
        description="Choose an item from Songs or Service Plan to view and present slides."
      />
    );
  }

  const canAttachSongBg = (flat: FlatDeckSlide): boolean =>
    isSongDeck && !flat.sectionId.startsWith('sec-blank-') && Boolean(onAssignSlideBackground);

  const handleSlideDragOver = (event: DragEvent<HTMLDivElement>, flat: FlatDeckSlide): void => {
    if (!canAttachSongBg(flat)) {
      return;
    }
    const payload = readServiceDragPayload(event.dataTransfer);
    if (payload?.source !== 'media') {
      return;
    }
    event.preventDefault();
    if (drop_target_index !== flat.flatIndex) {
      setDropTargetIndex(flat.flatIndex);
    }
  };

  const handleSlideDrop = (event: DragEvent<HTMLDivElement>, flat: FlatDeckSlide): void => {
    setDropTargetIndex(null);
    if (!canAttachSongBg(flat) || !onAssignSlideBackground) {
      return;
    }
    const payload = readServiceDragPayload(event.dataTransfer);
    if (payload?.source !== 'media') {
      return;
    }
    event.preventDefault();
    const media_item = visual_media.find((item) => item.id === payload.mediaId);
    if (!media_item) {
      return;
    }
    const slide_key = slideBackgroundKey(flat.sectionLabel, flat.slideIndexInSection);
    onAssignSlideBackground(slide_key, media_item);
  };

  const buildSlideContextMenu = (flat: FlatDeckSlide): ContextMenuEntry[] => {
    const is_real_song_slide = isSongDeck && !flat.sectionId.startsWith('sec-blank-');
    const slide_key = slideBackgroundKey(flat.sectionLabel, flat.slideIndexInSection);
    const items: ContextMenuEntry[] = [
      {
        id: `present-${flat.slide.id}-${flat.flatIndex}`,
        label: 'Present Live',
        icon: <IconPlayerPlay size={14} stroke={2} />,
        shortcut: 'Enter',
        onSelect: () => onPresentSlide(flat.flatIndex)
      },
      {
        id: `duplicate-${flat.slide.id}-${flat.flatIndex}`,
        label: 'Duplicate Slide',
        icon: <IconCopy size={14} stroke={2} />,
        shortcut: 'Ctrl+D',
        onSelect: () => onDuplicateSlide(flat.slide.id)
      },
      {
        type: 'submenu',
        id: `section-type-${flat.slide.id}-${flat.flatIndex}`,
        label: 'Section Type',
        icon: <IconTag size={14} stroke={2} />,
        items: sectionTypes.map((st) => ({
          id: `sec-type-${flat.slide.id}-${flat.flatIndex}-${st.id}`,
          label: st.label,
          onSelect: () => onChangeSectionType(flat.sectionId, st.id)
        }))
      }
    ];

    if (is_real_song_slide && onAssignSlideBackground) {
      items.push({
        type: 'submenu',
        id: `slide-bg-${flat.slide.id}-${flat.flatIndex}`,
        label: 'Set Slide Background',
        icon: <IconPhoto size={14} stroke={2} />,
        items:
          visual_media.length > 0
            ? visual_media.map((media_item) => ({
                id: `slide-bg-pick-${flat.flatIndex}-${media_item.id}`,
                label: media_item.name,
                onSelect: () => onAssignSlideBackground(slide_key, media_item)
              }))
            : [
                {
                  id: `slide-bg-empty-${flat.flatIndex}`,
                  label: 'Import media in Media Bin first',
                  disabled: true
                }
              ]
      });

      if (flat.slide.background && onClearSlideBackground) {
        items.push({
          id: `clear-slide-bg-${flat.slide.id}-${flat.flatIndex}`,
          label: 'Clear Slide Background',
          icon: <IconPhotoOff size={14} stroke={2} />,
          onSelect: () => onClearSlideBackground(slide_key)
        });
      }
    }

    if (isSongDeck && onQuickEditSong) {
      items.push({
        id: `quick-edit-${flat.slide.id}-${flat.flatIndex}`,
        label: 'Quick Edit Lyrics…',
        icon: <IconEdit size={14} stroke={2} />,
        onSelect: onQuickEditSong
      });
    }

    if (isSongDeck && onConvertSongToPresentation) {
      items.push({
        id: `convert-pres-${flat.slide.id}-${flat.flatIndex}`,
        label: 'Convert to Presentation…',
        icon: <IconPresentation size={14} stroke={2} />,
        onSelect: onConvertSongToPresentation
      });
    }

    if (!isSongDeck && onOpenInSlideEditor) {
      items.push({
        id: `slide-editor-${flat.slide.id}-${flat.flatIndex}`,
        label: 'Open in Slide Editor',
        icon: <IconEdit size={14} stroke={2} />,
        onSelect: () => onOpenInSlideEditor(flat.slide.id)
      });
    }

    items.push(
      { type: 'separator', id: `sep-${flat.slide.id}-${flat.flatIndex}` },
      {
        id: `delete-${flat.slide.id}-${flat.flatIndex}`,
        label: 'Delete Slide',
        icon: <IconTrash size={14} stroke={2} />,
        danger: true,
        onSelect: () => onDeleteSlide(flat.slide.id)
      }
    );
    return items;
  };

  if (viewMode === 'list') {
    const groups = groupFlatSlidesBySection(flat_slides);

    return (
      <div className="studio-slides-list" data-testid="slides-list">
        {groups.map((group) => {
          const section_color = getSectionColorVar(group.sectionType, sectionTypes);
          const slide_count_label = `${group.slides.length} ${group.slides.length === 1 ? 'slide' : 'slides'}`;

          return (
            <section
              key={`${group.sectionId}-${group.groupIndex}`}
              className="studio-slide-group"
              data-testid={`slide-group-${group.groupIndex}`}
              data-section-type={group.sectionType}
            >
              <header className="studio-slide-group-header">
                <div className="studio-slide-group-meta">
                  <span
                    className="studio-slide-group-bar"
                    style={{ backgroundColor: section_color }}
                    aria-hidden="true"
                  />
                  <span className="studio-slide-group-title">{group.sectionLabel}</span>
                  <span className="studio-slide-group-count">{slide_count_label}</span>
                </div>
                {group.groupIndex < 9 && (
                  <span className="studio-slide-group-key">{`Key ${group.groupIndex + 1}`}</span>
                )}
              </header>

              <div className="studio-slide-group-rows">
                {group.slides.map((flat) => {
                  const is_live = activeSlideIndex === flat.flatIndex;
                  const is_selected = selectedSlideIndex === flat.flatIndex;
                  const index_label = formatSlideIndex(flat.flatIndex);
                  const lyric_summary =
                    flat.slide.lines.length > 0 ? flat.slide.lines.join(' · ') : '(Empty slide)';
                  const line_count = flat.slide.lines.length;
                  const line_count_label = `${line_count} ${line_count === 1 ? 'line' : 'lines'}`;

                  return (
                    <ContextMenu
                      key={`${flat.slide.id}-${flat.flatIndex}`}
                      items={buildSlideContextMenu(flat)}
                    >
                      <div
                        className={
                          drop_target_index === flat.flatIndex
                            ? 'studio-slide-row studio-drop-active'
                            : 'studio-slide-row'
                        }
                        data-testid={`slide-row-${flat.flatIndex}`}
                        data-live={String(is_live)}
                        data-selected={String(is_selected)}
                        data-section-type={flat.sectionType}
                        onDragOver={(event) => handleSlideDragOver(event, flat)}
                        onDragLeave={() => {
                          if (drop_target_index === flat.flatIndex) {
                            setDropTargetIndex(null);
                          }
                        }}
                        onDrop={(event) => handleSlideDrop(event, flat)}
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          className="studio-slide-row-trigger"
                          aria-pressed={is_live}
                          aria-label={`Slide ${index_label} ${flat.sectionLabel}`}
                          onClick={() => onPresentSlide(flat.flatIndex)}
                          onDoubleClick={() =>
                            onDoubleClickSlide
                              ? onDoubleClickSlide(flat.flatIndex)
                              : onPresentSlide(flat.flatIndex)
                          }
                          onKeyDown={(event) =>
                            handleCardKeyDown(event, flat.flatIndex, onPresentSlide)
                          }
                        >
                          <span className="studio-slide-index studio-mono">{index_label}</span>
                          <span className="studio-slide-row-primary">{lyric_summary}</span>
                          {is_live ? (
                            <Badge tone="accent" className="studio-live-badge">
                              LIVE
                            </Badge>
                          ) : (
                            <span className="studio-slide-row-count">{line_count_label}</span>
                          )}
                        </div>
                      </div>
                    </ContextMenu>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    );
  }

  return (
    <div className="studio-slides-grid" data-testid="slides-grid">
      {flat_slides.map((flat) => {
        const is_live = activeSlideIndex === flat.flatIndex;
        const is_selected = selectedSlideIndex === flat.flatIndex;
        const index_label = formatSlideIndex(flat.flatIndex);
        const section_color = getSectionColorVar(flat.sectionType, sectionTypes);
        const thumb_state = buildThumbnailOutputState(flat, template);

        return (
          <ContextMenu
            key={`${flat.slide.id}-${flat.flatIndex}`}
            items={buildSlideContextMenu(flat)}
          >
            <div
              className={
                drop_target_index === flat.flatIndex
                  ? 'studio-slide-card studio-drop-active'
                  : 'studio-slide-card'
              }
              data-testid={`slide-card-${flat.flatIndex}`}
              data-live={String(is_live)}
              data-selected={String(is_selected)}
              data-section-type={flat.sectionType}
              data-has-bg={String(Boolean(flat.slide.background))}
              onDragOver={(event) => handleSlideDragOver(event, flat)}
              onDragLeave={() => {
                if (drop_target_index === flat.flatIndex) {
                  setDropTargetIndex(null);
                }
              }}
              onDrop={(event) => handleSlideDrop(event, flat)}
            >
              <div
                role="button"
                tabIndex={0}
                className="studio-slide-trigger"
                aria-pressed={is_live}
                aria-label={`Slide ${index_label} ${flat.sectionLabel}`}
                onClick={() => onPresentSlide(flat.flatIndex)}
                onDoubleClick={() =>
                  onDoubleClickSlide
                    ? onDoubleClickSlide(flat.flatIndex)
                    : onPresentSlide(flat.flatIndex)
                }
                onKeyDown={(event) => handleCardKeyDown(event, flat.flatIndex, onPresentSlide)}
              >
                <div
                  className="studio-slide-strip"
                  style={{ backgroundColor: section_color }}
                  aria-hidden="true"
                />
                <div className="studio-slide-header">
                  <div className="studio-slide-header-meta">
                    <span className="studio-slide-index studio-mono">{index_label}</span>
                    {flat.isSectionStart && (
                      <span className="studio-slide-label">{flat.sectionLabel}</span>
                    )}
                  </div>
                  <div className="studio-slide-header-badges">
                    {flat.slide.background && (
                      <span
                        className="studio-slide-bg-indicator"
                        data-testid={`slide-bg-indicator-${flat.flatIndex}`}
                        title="Custom slide background"
                      >
                        <IconPhoto size={12} stroke={2} />
                      </span>
                    )}
                    {is_live && (
                      <Badge tone="accent" className="studio-live-badge">
                        LIVE
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="studio-slide-thumb">
                  <OutputView state={thumb_state} isThumbnail muteMedia />
                </div>
              </div>
            </div>
          </ContextMenu>
        );
      })}
    </div>
  );
}

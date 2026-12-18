/**
 * renderer/views/control/MediaTab -- Bottom Bin Media tab with Playlists sidebar, 16:9 thumbnail grid, OS drop, FFmpeg transcode badges, and 1x Preview pane.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, model/data/media, and control/settings stores)
 * Invariant: Files import by reference; singlePreviewDoubleShow (default) vs singleClickShow obeys library settings; every card uses dark ContextMenu.
 */
import IconCopy from '@tabler/icons-react/icons/IconCopy';
import IconFolder from '@tabler/icons-react/icons/IconFolder';
import IconMusic from '@tabler/icons-react/icons/IconMusic';
import IconPhoto from '@tabler/icons-react/icons/IconPhoto';
import IconPlayerPause from '@tabler/icons-react/icons/IconPlayerPause';
import IconPlayerPlay from '@tabler/icons-react/icons/IconPlayerPlay';
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import IconSearch from '@tabler/icons-react/icons/IconSearch';
import IconTransform from '@tabler/icons-react/icons/IconTransform';
import IconTrash from '@tabler/icons-react/icons/IconTrash';
import IconVideo from '@tabler/icons-react/icons/IconVideo';
import IconX from '@tabler/icons-react/icons/IconX';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent, FormEvent, KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { resolveMediaLoop } from '../../../shared/types';
import type { MediaItem } from '../../../shared/types';
import { filterMediaItems, mediaKindChips } from '../../lib/media-filter';
import type { MediaKindFilter } from '../../lib/media-filter';
import { computeMediaPreviewWidth } from '../../lib/resize';
import {
  formatMediaDuration,
  formatMediaResolution,
  getDroppedFilePaths
} from '../../model/data/media';
import { clearServiceDragPayload, writeServiceDragPayload } from '../../model/data/playlists';
import { useControlStore } from '../../model/stores/control-store';
import { useOutputStore } from '../../model/stores/output-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import {
  Badge,
  Button,
  Chip,
  ContextMenu,
  EmptyState,
  IconButton,
  Modal,
  Slider,
  TextInput
} from '../ui';
import type { ContextMenuEntry } from '../ui';

const COLLECTION_ALL = 'All Media';
const COLLECTION_OUTSIDE = 'Outside';

function renderMediaPreviewStrip(
  item: MediaItem,
  playing: boolean,
  current_time: number,
  duration: number,
  on_toggle_play: () => void,
  on_seek: (next_sec: number) => void,
  on_time_update: (sec: number) => void,
  on_loaded_metadata: (dur: number) => void,
  on_ended: () => void,
  video_ref: React.RefObject<HTMLVideoElement | null>,
  audio_ref: React.RefObject<HTMLAudioElement | null>
) {
  if (item.kind === 'image') {
    return (
      <div className="studio-media-preview-stage">
        <img src={item.mediaUrl} alt={item.name} className="studio-media-preview-el" />
      </div>
    );
  }

  if (item.kind === 'audio') {
    return (
      <div className="studio-media-preview-audio">
        <audio
          ref={audio_ref}
          src={item.mediaUrl}
          loop={resolveMediaLoop(item)}
          onTimeUpdate={(e) => on_time_update(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration)) {
              on_loaded_metadata(e.currentTarget.duration);
            }
          }}
          onEnded={on_ended}
        />
        <IconButton
          size="md"
          label={playing ? 'Pause Audio Preview' : 'Play Audio Preview'}
          icon={
            playing ? (
              <IconPlayerPause size={16} stroke={2} />
            ) : (
              <IconPlayerPlay size={16} stroke={2} />
            )
          }
          onClick={on_toggle_play}
        />
        <div className="studio-media-preview-scrub" data-testid="media-preview-controls">
          <span className="studio-mono studio-media-preview-time" data-testid="media-preview-current">
            {formatMediaDuration(current_time)}
          </span>
          <Slider
            ariaLabel="Scrub audio preview"
            min={0}
            max={Math.max(1, Math.round(duration || item.durationSec || 1))}
            value={[
              Math.min(
                Math.round(current_time),
                Math.max(1, Math.round(duration || item.durationSec || 1))
              )
            ]}
            onValueChange={(vals) => on_seek(vals[0] ?? 0)}
          />
          <span
            className="studio-mono studio-media-preview-time"
            data-testid="media-preview-duration"
          >
            {formatMediaDuration(duration || item.durationSec)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="studio-media-preview-stage">
      <video
        ref={video_ref}
        src={item.mediaUrl}
        muted
        loop={resolveMediaLoop(item)}
        playsInline
        preload="metadata"
        className="studio-media-preview-el"
        onTimeUpdate={(e) => on_time_update(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            on_loaded_metadata(e.currentTarget.duration);
          }
        }}
        onEnded={on_ended}
      />
      <div className="studio-media-preview-controls" data-testid="media-preview-controls">
        <IconButton
          size="sm"
          label={playing ? 'Pause Video Preview' : 'Play Video Preview'}
          icon={
            playing ? (
              <IconPlayerPause size={14} stroke={2} />
            ) : (
              <IconPlayerPlay size={14} stroke={2} />
            )
          }
          onClick={on_toggle_play}
        />
        <span className="studio-mono studio-media-preview-time" data-testid="media-preview-current">
          {formatMediaDuration(current_time)}
        </span>
        <div className="studio-media-preview-slider">
          <Slider
            ariaLabel="Scrub video preview"
            min={0}
            max={Math.max(1, Math.round(duration || item.durationSec || 1))}
            value={[
              Math.min(
                Math.round(current_time),
                Math.max(1, Math.round(duration || item.durationSec || 1))
              )
            ]}
            onValueChange={(vals) => on_seek(vals[0] ?? 0)}
          />
        </div>
        <span
          className="studio-mono studio-media-preview-time"
          data-testid="media-preview-duration"
        >
          {formatMediaDuration(duration || item.durationSec)}
        </span>
      </div>
    </div>
  );
}

/**
 * Render Media tab right-aligned BinTabBar header actions (click mode toggle + `+ Import`, FigCraft #4441).
 */
export function MediaTabHeaderActions() {
  const active_collection = useControlStore((s) => s.mediaActiveCollection);
  const pickAndImportMedia = useControlStore((s) => s.pickAndImportMedia);
  const setMediaClickBehavior = useControlStore((s) => s.setMediaClickBehavior);
  const click_behavior = useSettingsStore((s) => s.library.mediaClickBehavior);

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        aria-label="Toggle media click mode"
        title={
          click_behavior === 'singlePreviewDoubleShow'
            ? 'Click behavior (saved in Settings): Single-click previews, double-click shows on output'
            : 'Click behavior (saved in Settings): Single-click shows on output'
        }
        data-testid="media-click-mode-toggle"
        onClick={() => {
          void setMediaClickBehavior(
            click_behavior === 'singlePreviewDoubleShow'
              ? 'singleClickShow'
              : 'singlePreviewDoubleShow'
          );
        }}
      >
        {click_behavior === 'singlePreviewDoubleShow' ? '1× Prev · 2× Show' : '1× Show'}
      </Button>
      <Button
        size="sm"
        variant="primary"
        data-testid="media-import-button"
        onClick={() => {
          const target_collection =
            active_collection !== COLLECTION_ALL && active_collection !== COLLECTION_OUTSIDE
              ? active_collection
              : undefined;
          void pickAndImportMedia(target_collection);
        }}
      >
        <IconPlus size={14} stroke={2} />
        Import
      </Button>
    </>
  );
}

/**
 * Render the Bottom Bin Media tab with collection playlists, 16:9 thumbnail grid, drag/drop import,
 * codec transcode progress, and dismissible scrubbable 1x Preview pane.
 */
export function MediaTab() {
  const media_items = useControlStore((s) => s.mediaItems);
  const media_collections = useControlStore((s) => s.mediaCollections);
  const active_collection = useControlStore((s) => s.mediaActiveCollection);
  const setActiveCollection = useControlStore((s) => s.setMediaActiveCollection);
  const preview_media_id = useControlStore((s) => s.previewMediaId);
  const transcode_jobs = useControlStore((s) => s.transcodeJobs);
  const importMediaPaths = useControlStore((s) => s.importMediaPaths);
  const pickAndImportMedia = useControlStore((s) => s.pickAndImportMedia);
  const copyMediaToFolder = useControlStore((s) => s.copyMediaToFolder);
  const transcodeMedia = useControlStore((s) => s.transcodeMedia);
  const cancelMediaTranscode = useControlStore((s) => s.cancelMediaTranscode);
  const createMediaCollection = useControlStore((s) => s.createMediaCollection);
  const setMediaItemCollections = useControlStore((s) => s.setMediaItemCollections);
  const setMediaItemLoop = useControlStore((s) => s.setMediaItemLoop);
  const revealMedia = useControlStore((s) => s.revealMedia);
  const removeMedia = useControlStore((s) => s.removeMedia);
  const requestDangerConfirm = useControlStore((s) => s.requestDangerConfirm);
  const setPreviewMediaId = useControlStore((s) => s.setPreviewMediaId);
  const presentMediaBackground = useControlStore((s) => s.presentMediaBackground);
  const setLogoMedia = useControlStore((s) => s.setLogoMedia);
  const playMediaAudio = useControlStore((s) => s.playMediaAudio);
  const addMediaToService = useControlStore((s) => s.addMediaToService);

  const click_behavior = useSettingsStore((s) => s.library.mediaClickBehavior);
  const persisted_preview_width_px =
    useSettingsStore((s) => s.machine.workspaceLayout.mediaPreviewWidthPx) ?? 220;
  const updateWorkspaceLayout = useSettingsStore((s) => s.updateWorkspaceLayout);
  const live_background_src = useOutputStore((s) => s.outputState.background?.src ?? null);
  const live_audio = useOutputStore((s) => s.outputState.audio);

  const [drag_over, setDragOver] = useState(false);
  const [media_search, setMediaSearch] = useState('');
  const [media_kind, setMediaKind] = useState<MediaKindFilter>('all');
  const [new_collection_open, setNewCollectionOpen] = useState(false);
  const [new_collection_name, setNewCollectionName] = useState('');
  const [preview_playing, setPreviewPlaying] = useState(false);
  const [preview_time_sec, setPreviewTimeSec] = useState(0);
  const [preview_duration_sec, setPreviewDurationSec] = useState(0);
  const [drag_preview_width_px, setDragPreviewWidthPx] = useState<number | null>(null);

  const media_root_ref = useRef<HTMLDivElement | null>(null);
  const preview_drag_ref = useRef<{ startX: number; startWidth: number } | null>(null);
  const drag_width_ref = useRef<number | null>(null);
  const video_preview_ref = useRef<HTMLVideoElement | null>(null);
  const audio_preview_ref = useRef<HTMLAudioElement | null>(null);

  const preview_width_px = drag_preview_width_px ?? persisted_preview_width_px;

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent): void => {
      const drag = preview_drag_ref.current;
      if (!drag) {
        return;
      }
      const root_width = media_root_ref.current?.getBoundingClientRect().width || 1200;
      const next_width = computeMediaPreviewWidth(
        drag.startWidth,
        event.clientX - drag.startX,
        root_width
      );
      drag_width_ref.current = next_width;
      setDragPreviewWidthPx(next_width);
    };

    const handlePointerUp = (): void => {
      const drag = preview_drag_ref.current;
      if (!drag) {
        return;
      }
      preview_drag_ref.current = null;
      const final_width = drag_width_ref.current;
      drag_width_ref.current = null;
      setDragPreviewWidthPx(null);
      if (final_width !== null) {
        void updateWorkspaceLayout({ mediaPreviewWidthPx: final_width });
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [updateWorkspaceLayout]);

  const startPreviewResize = (event: ReactPointerEvent<HTMLDivElement>): void => {
    event.preventDefault();
    preview_drag_ref.current = {
      startX: event.clientX,
      startWidth: preview_width_px
    };
    drag_width_ref.current = preview_width_px;
  };

  const handlePreviewSplitterKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }
    event.preventDefault();
    const delta = event.key === 'ArrowLeft' ? -16 : 16;
    const root_width = media_root_ref.current?.getBoundingClientRect().width || 1200;
    const next_width = computeMediaPreviewWidth(preview_width_px, delta, root_width);
    void updateWorkspaceLayout({ mediaPreviewWidthPx: next_width });
  };

  const outside_count = useMemo(
    () => media_items.filter((item) => item.isOutsideMediaFolder).length,
    [media_items]
  );

  const collection_counts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const col of media_collections) {
      counts.set(col, 0);
    }
    for (const item of media_items) {
      for (const col of item.collections) {
        counts.set(col, (counts.get(col) ?? 0) + 1);
      }
    }
    return counts;
  }, [media_collections, media_items]);

  const media_chips = useMemo(() => mediaKindChips(media_items), [media_items]);

  const visible_items = useMemo(() => {
    let in_collection = media_items;
    if (active_collection === COLLECTION_OUTSIDE) {
      in_collection = media_items.filter((item) => item.isOutsideMediaFolder);
    } else if (active_collection !== COLLECTION_ALL) {
      in_collection = media_items.filter((item) => item.collections.includes(active_collection));
    }
    return filterMediaItems(in_collection, media_search, media_kind);
  }, [media_items, active_collection, media_search, media_kind]);

  const is_filtering = media_search.trim() !== '' || media_kind !== 'all';

  const preview_item = useMemo(
    () => media_items.find((item) => item.id === preview_media_id) ?? null,
    [media_items, preview_media_id]
  );

  useEffect(() => {
    setPreviewPlaying(false);
    setPreviewTimeSec(0);
    setPreviewDurationSec(preview_item?.durationSec ?? 0);
  }, [preview_item?.id, preview_item?.durationSec]);

  const handleTogglePreviewPlay = (): void => {
    const el =
      preview_item?.kind === 'audio' ? audio_preview_ref.current : video_preview_ref.current;
    if (!el) {
      return;
    }
    if (el.paused) {
      void el.play().catch(() => {});
      setPreviewPlaying(true);
    } else {
      el.pause();
      setPreviewPlaying(false);
    }
  };

  const handleSeekPreview = (next_sec: number): void => {
    setPreviewTimeSec(next_sec);
    const el =
      preview_item?.kind === 'audio' ? audio_preview_ref.current : video_preview_ref.current;
    if (el && Number.isFinite(next_sec)) {
      el.currentTime = next_sec;
    }
  };

  const handleCardClick = (item: MediaItem): void => {
    setPreviewMediaId(item.id);
    if (click_behavior === 'singleClickShow') {
      presentMediaBackground(item);
    }
  };

  const handleCardDoubleClick = (item: MediaItem): void => {
    setPreviewMediaId(item.id);
    if (click_behavior === 'singleClickShow' && item.kind === 'audio') {
      return;
    }
    // Changing background keeps Clear mode intact so cleared lyrics never flash back on screen.
    presentMediaBackground(item);
  };

  const handleCardKeyDown = (event: KeyboardEvent<HTMLDivElement>, item: MediaItem): void => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      presentMediaBackground(item);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    if (!drag_over) {
      setDragOver(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>): void => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setDragOver(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    setDragOver(false);
    const files = Array.from(event.dataTransfer?.files ?? []);
    const paths = getDroppedFilePaths(files);
    if (paths.length === 0) {
      return;
    }
    const target_collection =
      active_collection !== COLLECTION_ALL && active_collection !== COLLECTION_OUTSIDE
        ? active_collection
        : undefined;
    void importMediaPaths(paths, target_collection);
  };

  const handleCreateCollectionSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!new_collection_name.trim()) {
      return;
    }
    const name = new_collection_name.trim();
    await createMediaCollection(name);
    setActiveCollection(name);
    setNewCollectionName('');
    setNewCollectionOpen(false);
  };

  const buildMediaContextMenu = (item: MediaItem): ContextMenuEntry[] => {
    const job = transcode_jobs[item.id];
    const entries: ContextMenuEntry[] = [
      item.kind === 'audio'
        ? {
            id: `media-play-audio-${item.id}`,
            label:
              live_audio.src === item.mediaUrl && live_audio.status === 'playing'
                ? 'Pause Audio'
                : 'Play Audio',
            icon: <IconPlayerPlay size={14} stroke={2} />,
            onSelect: () => playMediaAudio(item)
          }
        : {
            id: `media-set-bg-${item.id}`,
            label: 'Set as Background',
            icon: <IconPlayerPlay size={14} stroke={2} />,
            onSelect: () => presentMediaBackground(item)
          },
      {
        id: `media-add-service-${item.id}`,
        label: 'Add to Service',
        icon: <IconPlus size={14} stroke={2} />,
        onSelect: () => {
          void addMediaToService(item);
        }
      }
    ];

    if (item.kind !== 'audio') {
      entries.push({
        id: `media-set-logo-${item.id}`,
        label: 'Set as Logo',
        icon: <IconPhoto size={14} stroke={2} />,
        onSelect: () => {
          void setLogoMedia(item.mediaUrl);
        }
      });
    }

    if (item.kind === 'video' || item.kind === 'audio') {
      entries.push({
        type: 'checkbox',
        id: `media-loop-${item.id}`,
        label: 'Loop Playback',
        checked: resolveMediaLoop(item),
        onCheckedChange: (checked) => {
          void setMediaItemLoop(item.id, checked);
        }
      });
    }

    if (item.isOutsideMediaFolder) {
      entries.push({
        id: `media-copy-in-${item.id}`,
        label: 'Copy into Media Folder',
        icon: <IconCopy size={14} stroke={2} />,
        onSelect: () => {
          void copyMediaToFolder(item.id);
        }
      });
    }

    if (item.kind !== 'image') {
      if (job) {
        entries.push({
          id: `media-cancel-tx-${item.id}`,
          label: 'Cancel Transcode',
          icon: <IconX size={14} stroke={2} />,
          onSelect: () => {
            void cancelMediaTranscode(item.id);
          }
        });
      } else {
        entries.push({
          id: `media-transcode-${item.id}`,
          label: 'Transcode to MP4…',
          icon: <IconTransform size={14} stroke={2} />,
          onSelect: () => {
            void transcodeMedia(item.id, false);
          }
        });
      }
    }

    if (media_collections.length > 0) {
      entries.push({
        type: 'submenu',
        id: `media-collections-sub-${item.id}`,
        label: 'Collections',
        items: media_collections.map((col) => ({
          type: 'checkbox',
          id: `media-col-${item.id}-${col}`,
          label: col,
          checked: item.collections.includes(col),
          onCheckedChange: (checked) => {
            const next_cols = checked
              ? Array.from(new Set([...item.collections, col]))
              : item.collections.filter((existing) => existing !== col);
            void setMediaItemCollections(item.id, next_cols);
          }
        }))
      });
    }

    entries.push(
      {
        id: `media-reveal-${item.id}`,
        label: 'Reveal in File Manager',
        icon: <IconFolder size={14} stroke={2} />,
        onSelect: () => {
          void revealMedia(item.id);
        }
      },
      { type: 'separator', id: `media-sep-${item.id}` },
      {
        id: `media-remove-${item.id}`,
        label: 'Remove',
        icon: <IconTrash size={14} stroke={2} />,
        danger: true,
        onSelect: () => {
          requestDangerConfirm({
            title: 'Remove Media',
            description: `Do you really want to remove "${item.name}" from the Media Library?`,
            detail:
              'Only the library reference in media.json is removed; the original file on disk stays untouched.',
            confirmLabel: 'Remove Media',
            onConfirm: () => removeMedia(item.id)
          });
        }
      }
    );

    return entries;
  };

  return (
    <div
      ref={media_root_ref}
      className={drag_over ? 'studio-media studio-drop-active' : 'studio-media'}
      data-testid="bottom-panel-media"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <aside
        className="studio-media-sidebar"
        data-testid="media-sidebar"
        aria-label="Media Playlists"
      >
        <div className="studio-media-sidebar-label">PLAYLISTS</div>

        <div
          role="button"
          tabIndex={0}
          className="studio-media-playlist-item"
          data-selected={String(active_collection === COLLECTION_ALL)}
          onClick={() => setActiveCollection(COLLECTION_ALL)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActiveCollection(COLLECTION_ALL);
            }
          }}
        >
          <span>All Media</span>
          <span className="studio-mono">{media_items.length}</span>
        </div>

        {media_collections.map((collection_name) => (
          <div
            key={collection_name}
            role="button"
            tabIndex={0}
            className="studio-media-playlist-item"
            data-selected={String(active_collection === collection_name)}
            onClick={() => setActiveCollection(collection_name)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveCollection(collection_name);
              }
            }}
          >
            <span>{collection_name}</span>
            <span className="studio-mono">{collection_counts.get(collection_name) ?? 0}</span>
          </div>
        ))}

        <div
          role="button"
          tabIndex={0}
          className="studio-media-playlist-item"
          data-selected={String(active_collection === COLLECTION_OUTSIDE)}
          onClick={() => setActiveCollection(COLLECTION_OUTSIDE)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActiveCollection(COLLECTION_OUTSIDE);
            }
          }}
        >
          <span>Outside</span>
          <span
            className="studio-media-outside-count studio-mono"
            data-testid="media-outside-count"
          >
            {outside_count > 0 ? `! ${outside_count}` : '0'}
          </span>
        </div>

        <div
          role="button"
          tabIndex={0}
          className="studio-media-playlist-item studio-media-playlist-add"
          onClick={() => setNewCollectionOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setNewCollectionOpen(true);
            }
          }}
        >
          <IconPlus size={12} stroke={2} />
          <span>Playlist</span>
        </div>
      </aside>

      <div className="studio-media-main" data-testid="media-main">
        <div className="studio-pres-toolbar" data-testid="media-toolbar">
          <div className="studio-search-wrap studio-pres-search">
            <IconSearch size={14} stroke={2} className="studio-search-icon" aria-hidden="true" />
            <TextInput
              aria-label="Search media"
              data-testid="media-search-input"
              placeholder="Search media..."
              value={media_search}
              onChange={(event) => setMediaSearch(event.target.value)}
            />
            <span className="studio-keycap studio-mono" aria-hidden="true">
              /
            </span>
          </div>

          <div className="studio-pres-tags" role="group" aria-label="Media types">
            {media_chips.map((chip) => (
              <Chip
                key={chip.value}
                selected={media_kind === chip.value}
                onClick={() => setMediaKind(chip.value)}
              >
                {chip.label}
              </Chip>
            ))}
          </div>
        </div>

        <div className="studio-media-grid-wrap" data-testid="media-grid">
          {visible_items.length === 0 ? (
            <div className="studio-media-empty">
              <EmptyState
                icon={<IconPhoto size={24} stroke={1.75} />}
                title={
                  media_items.length === 0
                    ? 'Drop videos, images, or audio here'
                    : is_filtering
                      ? 'No media match your search'
                      : `No items in ${active_collection}`
                }
                description="Import loops, stills, or audio tracks by reference without moving files."
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const target_collection =
                        active_collection !== COLLECTION_ALL &&
                        active_collection !== COLLECTION_OUTSIDE
                          ? active_collection
                          : undefined;
                      void pickAndImportMedia(target_collection);
                    }}
                  >
                    + Import Media
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="studio-media-grid">
              {visible_items.map((item) => {
                const job = transcode_jobs[item.id];
                const is_live =
                  item.kind === 'audio'
                    ? live_audio.src === item.mediaUrl && live_audio.status === 'playing'
                    : live_background_src === item.mediaUrl;
                const is_preview = preview_media_id === item.id && !is_live;
                const is_looping = resolveMediaLoop(item);
                const type_label =
                  item.kind === 'image'
                    ? 'IMG'
                    : item.kind === 'audio'
                      ? is_looping
                        ? 'AUD · LOOP'
                        : 'AUD'
                      : item.codecStatus === 'needs-transcode'
                        ? (item.name.split('.').pop()?.toUpperCase() ?? 'VID')
                        : is_looping
                          ? 'LOOP'
                          : 'VID';
                const meta_right = job
                  ? `${job.percent}%`
                  : item.kind === 'image'
                    ? formatMediaResolution(item.width, item.height) || 'IMG'
                    : formatMediaDuration(item.durationSec);

                return (
                  <ContextMenu key={item.id} items={buildMediaContextMenu(item)}>
                    <div
                      role="button"
                      tabIndex={0}
                      draggable
                      className="studio-media-card"
                      data-testid={`media-card-${item.id}`}
                      data-live={String(is_live)}
                      data-preview={String(is_preview)}
                      onClick={() => handleCardClick(item)}
                      onDoubleClick={() => handleCardDoubleClick(item)}
                      onKeyDown={(e) => handleCardKeyDown(e, item)}
                      onDragStart={(e) => {
                        writeServiceDragPayload(e.dataTransfer, {
                          source: 'media',
                          mediaId: item.id
                        });
                      }}
                      onDragEnd={() => {
                        clearServiceDragPayload();
                      }}
                    >
                      <div className="studio-media-thumb">
                        {item.kind === 'image' ? (
                          <img
                            src={item.mediaUrl}
                            alt={item.name}
                            draggable={false}
                            className="studio-media-thumb-img"
                            loading="lazy"
                          />
                        ) : item.kind === 'video' ? (
                          <video
                            src={item.mediaUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="studio-media-thumb-img"
                          />
                        ) : (
                          <div className="studio-media-thumb-audio">
                            <IconMusic size={22} stroke={1.75} />
                          </div>
                        )}

                        <div className="studio-media-badges-top">
                          <Badge tone="neutral" className="studio-media-type-badge studio-mono">
                            {type_label}
                          </Badge>

                          {/* Top-right slot: transcode % > LIVE > PREVIEW > "! outside" (one badge at a time). */}
                          <div className="studio-media-badges-right">
                            {job ? (
                              <Badge tone="warning">{`${job.percent}%`}</Badge>
                            ) : is_live ? (
                              <Badge tone="accent" className="studio-live-badge">
                                LIVE
                              </Badge>
                            ) : is_preview ? (
                              <Badge tone="info">PREVIEW</Badge>
                            ) : item.isOutsideMediaFolder ? (
                              <Badge tone="warning" className="studio-media-outside-badge">
                                ! outside
                              </Badge>
                            ) : null}
                          </div>
                        </div>

                        {job && (
                          <div className="studio-media-progress-track">
                            <div
                              className="studio-media-progress-fill"
                              style={{ width: `${job.percent}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="studio-media-card-footer">
                        <span className="studio-media-card-name" title={item.name}>
                          {item.name}
                        </span>
                        <span className="studio-media-card-meta studio-mono">{meta_right}</span>
                      </div>
                    </div>
                  </ContextMenu>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize Media Preview"
        tabIndex={0}
        className="studio-splitter"
        data-testid="media-preview-splitter"
        onPointerDown={startPreviewResize}
        onKeyDown={handlePreviewSplitterKeyDown}
      />

      <aside
        className="studio-media-preview-pane"
        data-testid="media-preview-pane"
        data-has-item={String(Boolean(preview_item))}
        style={{ width: `${preview_width_px}px` }}
      >
          <div className="studio-media-preview-header">
            <span className="studio-media-preview-title">PREVIEW · 1×</span>
            {preview_item && (
              <IconButton
                size="sm"
                label="Close Preview"
                icon={<IconX size={14} stroke={2} />}
                className="studio-media-preview-close"
                onClick={() => setPreviewMediaId(null)}
              />
            )}
          </div>

          {!preview_item ? (
            <div className="studio-media-preview-empty" data-testid="media-preview-empty">
              <IconPhoto size={20} stroke={1.75} />
              <span>Select media to preview</span>
            </div>
          ) : (
            <>
              {renderMediaPreviewStrip(
                preview_item,
                preview_playing,
                preview_time_sec,
                preview_duration_sec,
                handleTogglePreviewPlay,
                handleSeekPreview,
                setPreviewTimeSec,
                setPreviewDurationSec,
                () => setPreviewPlaying(false),
                video_preview_ref,
                audio_preview_ref
              )}

              <div className="studio-media-preview-info">
                <div className="studio-media-preview-name" title={preview_item.name}>
                  {preview_item.name}
                </div>
                <div className="studio-meta-label studio-mono">
                  {[
                    preview_item.videoCodec?.toUpperCase() ??
                      preview_item.audioCodec?.toUpperCase() ??
                      preview_item.kind.toUpperCase(),
                    preview_item.kind === 'image'
                      ? formatMediaResolution(preview_item.width, preview_item.height)
                      : formatMediaDuration(preview_item.durationSec),
                    preview_item.kind === 'image'
                      ? ''
                      : resolveMediaLoop(preview_item)
                        ? 'Loop'
                        : 'Once'
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
                {preview_item.codecWarning && (
                  <div className="studio-media-warning">
                    <IconVideo size={13} stroke={2} />
                    <span>{preview_item.codecWarning}</span>
                  </div>
                )}
              </div>

              <div className="studio-media-preview-actions">
                <Button
                  size="sm"
                  variant="primary"
                  className="studio-media-preview-primary"
                  onClick={() => presentMediaBackground(preview_item)}
                >
                  {preview_item.kind === 'audio' ? 'Play Audio' : 'Set Background'}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    void addMediaToService(preview_item);
                  }}
                >
                  + Service
                </Button>
                {preview_item.isOutsideMediaFolder && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      void copyMediaToFolder(preview_item.id);
                    }}
                  >
                    Copy In
                  </Button>
                )}
                {preview_item.kind !== 'image' &&
                  (transcode_jobs[preview_item.id] ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        void cancelMediaTranscode(preview_item.id);
                      }}
                    >
                      Cancel
                    </Button>
                  ) : preview_item.codecStatus === 'needs-transcode' ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        void transcodeMedia(preview_item.id, false);
                      }}
                    >
                      Transcode MP4
                    </Button>
                  ) : null)}
              </div>
            </>
          )}
        </aside>

      <Modal
        open={new_collection_open}
        onOpenChange={setNewCollectionOpen}
        title="New Media Playlist"
        description="Group media items without copying files on disk."
        footer={
          <>
            <Button size="sm" variant="secondary" onClick={() => setNewCollectionOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="primary"
              type="submit"
              form="studio-new-media-collection-form"
            >
              Create
            </Button>
          </>
        }
      >
        <form
          id="studio-new-media-collection-form"
          onSubmit={(e) => void handleCreateCollectionSubmit(e)}
        >
          <TextInput
            label="Playlist Name"
            value={new_collection_name}
            onChange={(e) => setNewCollectionName(e.target.value)}
            placeholder="e.g. Easter Loops"
            autoFocus
          />
        </form>
      </Modal>
    </div>
  );
}

/**
 * renderer/views/control/ServicePanel -- Left-bottom Service Plan builder with playlist CRUD, mixed items, drag/menu reorder, and operator notes.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/* and control-store)
 * Invariant: Supports mixed items (song, verse, media, audio, countdown, presentation, note), autosaved to playlists/<id>.json; operator notes never render live.
 */
import IconArrowDown from '@tabler/icons-react/icons/IconArrowDown';
import IconArrowUp from '@tabler/icons-react/icons/IconArrowUp';
import IconCopy from '@tabler/icons-react/icons/IconCopy';
import IconEdit from '@tabler/icons-react/icons/IconEdit';
import IconList from '@tabler/icons-react/icons/IconList';
import IconPlayerPlay from '@tabler/icons-react/icons/IconPlayerPlay';
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import IconTrash from '@tabler/icons-react/icons/IconTrash';
import { useState } from 'react';
import type { DragEvent, FormEvent, KeyboardEvent } from 'react';
import { resolveMediaLoop } from '../../../shared/types';
import type { ServiceItem, ServiceItemKind } from '../../../shared/types';
import {
  clearServiceDragPayload,
  hasServiceDragPayload,
  readServiceDragPayload,
  writeServiceDragPayload
} from '../../model/data/playlists';
import { useControlStore } from '../../model/stores/control-store';
import {
  Badge,
  Button,
  ContextMenu,
  EmptyState,
  IconButton,
  Modal,
  Select,
  Textarea,
  TextInput
} from '../ui';
import type { ContextMenuEntry } from '../ui';

const KIND_BADGE_MAP: Record<ServiceItemKind, { label: string; className: string }> = {
  song: { label: 'SONG', className: 'studio-service-badge--song' },
  verse: { label: 'BIBLE', className: 'studio-service-badge--verse' },
  media: { label: 'VID', className: 'studio-service-badge--media' },
  audio: { label: 'AUD', className: 'studio-service-badge--audio' },
  presentation: { label: 'DECK', className: 'studio-service-badge--deck' },
  countdown: { label: 'TIME', className: 'studio-service-badge--time' },
  note: { label: 'NOTE', className: 'studio-service-badge--note' }
};

function getKindBadge(item: ServiceItem): { label: string; className: string } {
  if (item.kind === 'media' && item.mediaKind === 'image') {
    return { label: 'IMG', className: 'studio-service-badge--media' };
  }
  return KIND_BADGE_MAP[item.kind];
}

/**
 * Render the Service Plan panel with playlist switcher, new/delete playlist, drag/menu reorderable mixed items,
 * and per-item operator note modals.
 */
export function ServicePanel() {
  const playlists = useControlStore((s) => s.playlists);
  const active_playlist = useControlStore((s) => s.activePlaylist);
  const active_service_item_id = useControlStore((s) => s.activeServiceItemId);
  const save_status = useControlStore((s) => s.playlistSaveStatus);
  const openPlaylist = useControlStore((s) => s.openPlaylist);
  const createPlaylist = useControlStore((s) => s.createPlaylist);
  const renamePlaylist = useControlStore((s) => s.renamePlaylist);
  const deletePlaylist = useControlStore((s) => s.deletePlaylist);
  const addNoteToService = useControlStore((s) => s.addNoteToService);
  const selectServiceItem = useControlStore((s) => s.selectServiceItem);
  const reorderServiceItem = useControlStore((s) => s.reorderServiceItem);
  const moveServiceItem = useControlStore((s) => s.moveServiceItem);
  const duplicateServiceItem = useControlStore((s) => s.duplicateServiceItem);
  const updateServiceItemNote = useControlStore((s) => s.updateServiceItemNote);
  const removeServiceItem = useControlStore((s) => s.removeServiceItem);
  const requestDangerConfirm = useControlStore((s) => s.requestDangerConfirm);
  const media_items = useControlStore((s) => s.mediaItems);
  const setMediaItemLoop = useControlStore((s) => s.setMediaItemLoop);
  const addSongToService = useControlStore((s) => s.addSongToService);
  const addPresentationToService = useControlStore((s) => s.addPresentationToService);
  const addMediaToService = useControlStore((s) => s.addMediaToService);
  const queueBibleToService = useControlStore((s) => s.queueBibleToService);

  const [new_playlist_open, setNewPlaylistOpen] = useState(false);
  const [new_playlist_name, setNewPlaylistName] = useState('Sunday Morning Service');
  const [rename_playlist_open, setRenamePlaylistOpen] = useState(false);
  const [rename_playlist_name, setRenamePlaylistName] = useState('');
  const [add_note_open, setAddNoteOpen] = useState(false);
  const [new_note_title, setNewNoteTitle] = useState('');
  const [new_note_body, setNewNoteBody] = useState('');
  const [editing_note_item, setEditingNoteItem] = useState<ServiceItem | null>(null);
  const [editing_note_text, setEditingNoteText] = useState('');
  const [drag_index, setDragIndex] = useState<number | null>(null);
  const [drop_target, setDropTarget] = useState<{ index: number; position: 'before' | 'after' } | null>(
    null
  );
  const [panel_drag_over, setPanelDragOver] = useState(false);

  const valid_playlists = playlists.filter((pl) => !pl.corrupt);
  const items = active_playlist?.items ?? [];

  const handleCreatePlaylistSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!new_playlist_name.trim()) {
      return;
    }
    await createPlaylist(new_playlist_name.trim());
    setNewPlaylistOpen(false);
  };

  const handleRenamePlaylistSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!rename_playlist_name.trim()) {
      return;
    }
    await renamePlaylist(rename_playlist_name.trim());
    setRenamePlaylistOpen(false);
  };

  const handleAddNoteSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!new_note_title.trim() && !new_note_body.trim()) {
      return;
    }
    await addNoteToService(new_note_title.trim() || 'Service Note', new_note_body);
    setNewNoteTitle('');
    setNewNoteBody('');
    setAddNoteOpen(false);
  };

  const handleEditNoteSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!editing_note_item) {
      return;
    }
    await updateServiceItemNote(editing_note_item.id, editing_note_text);
    setEditingNoteItem(null);
    setEditingNoteText('');
  };

  const handleItemKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
    item: ServiceItem
  ): void => {
    if (event.altKey && event.key === 'ArrowUp') {
      event.preventDefault();
      void moveServiceItem(item.id, 'up');
      return;
    }
    if (event.altKey && event.key === 'ArrowDown') {
      event.preventDefault();
      void moveServiceItem(item.id, 'down');
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      void selectServiceItem(item.id, { presentFirst: true });
    }
  };

  const resetDragState = (): void => {
    setDragIndex(null);
    setDropTarget(null);
    setPanelDragOver(false);
    clearServiceDragPayload();
  };

  const applyServiceDrop = (
    event: DragEvent<HTMLElement>,
    row_target?: { index: number; position: 'before' | 'after' }
  ): void => {
    const payload = readServiceDragPayload(event.dataTransfer);
    const active_drag = payload ?? (drag_index !== null && items[drag_index]
      ? { source: 'service-item' as const, index: drag_index, itemId: items[drag_index].id }
      : null);
    if (!active_drag) {
      resetDragState();
      return;
    }

    const insert_index = row_target
      ? row_target.position === 'after'
        ? row_target.index + 1
        : row_target.index
      : undefined;

    if (active_drag.source === 'service-item') {
      if (items.length > 1) {
        const from_index = active_drag.index;
        const raw_target = insert_index ?? items.length;
        const adjusted_target = from_index < raw_target ? raw_target - 1 : raw_target;
        const clamped_target = Math.max(0, Math.min(items.length - 1, adjusted_target));
        if (clamped_target !== from_index) {
          void reorderServiceItem(from_index, clamped_target);
        }
      }
      resetDragState();
      return;
    }

    if (active_drag.source === 'song') {
      const song = useControlStore.getState().songs.find((s) => s.slug === active_drag.slug);
      if (song) {
        void addSongToService(song, insert_index);
      }
      resetDragState();
      return;
    }

    if (active_drag.source === 'presentation') {
      const pres = useControlStore
        .getState()
        .presentations.find((p) => p.slug === active_drag.slug);
      if (pres) {
        void addPresentationToService(pres, insert_index);
      }
      resetDragState();
      return;
    }

    if (active_drag.source === 'media') {
      const media_item = useControlStore
        .getState()
        .mediaItems.find((m) => m.id === active_drag.mediaId);
      if (media_item) {
        void addMediaToService(media_item, insert_index);
      }
      resetDragState();
      return;
    }

    if (active_drag.source === 'bible' && active_drag.verses.length > 0) {
      void queueBibleToService(
        active_drag.verses,
        active_drag.translationAbbreviation,
        active_drag.translationId,
        insert_index
      );
    }
    resetDragState();
  };

  const handleDragStart = (event: DragEvent<HTMLDivElement>, item: ServiceItem, index: number): void => {
    setDragIndex(index);
    writeServiceDragPayload(event.dataTransfer, {
      source: 'service-item',
      index,
      itemId: item.id
    });
  };

  const handleRowDragOver = (event: DragEvent<HTMLDivElement>, index: number): void => {
    if (!hasServiceDragPayload(event.dataTransfer) && drag_index === null) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const payload = readServiceDragPayload(event.dataTransfer);
    try {
      event.dataTransfer.dropEffect =
        payload?.source === 'service-item' || drag_index !== null ? 'move' : 'copy';
    } catch {
      // Some test shims expose read-only dropEffect.
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const position: 'before' | 'after' =
      rect.height > 0 && event.clientY >= rect.top + rect.height / 2 ? 'after' : 'before';
    if (!panel_drag_over) {
      setPanelDragOver(true);
    }
    if (drop_target?.index !== index || drop_target.position !== position) {
      setDropTarget({ index, position });
    }
  };

  const handleRowDrop = (event: DragEvent<HTMLDivElement>, index: number): void => {
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    const position: 'before' | 'after' =
      rect.height > 0 && event.clientY >= rect.top + rect.height / 2 ? 'after' : 'before';
    applyServiceDrop(event, { index, position });
  };

  const handlePanelDragOver = (event: DragEvent<HTMLElement>): void => {
    if (!hasServiceDragPayload(event.dataTransfer) && drag_index === null) {
      return;
    }
    event.preventDefault();
    const payload = readServiceDragPayload(event.dataTransfer);
    try {
      event.dataTransfer.dropEffect =
        payload?.source === 'service-item' || drag_index !== null ? 'move' : 'copy';
    } catch {
      // Some test shims expose read-only dropEffect.
    }
    if (!panel_drag_over) {
      setPanelDragOver(true);
    }
    if (drop_target !== null) {
      setDropTarget(null);
    }
  };

  const handlePanelDragLeave = (event: DragEvent<HTMLElement>): void => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setPanelDragOver(false);
    setDropTarget(null);
  };

  const handlePanelDrop = (event: DragEvent<HTMLElement>): void => {
    if (!hasServiceDragPayload(event.dataTransfer) && drag_index === null) {
      return;
    }
    event.preventDefault();
    applyServiceDrop(event);
  };

  const handleDragEnd = (): void => {
    resetDragState();
  };

  const buildItemContextMenu = (item: ServiceItem, index: number): ContextMenuEntry[] => {
    const matched_media =
      item.kind === 'media' || item.kind === 'audio'
        ? media_items.find(
            (entry) =>
              (item.mediaId && entry.id === item.mediaId) ||
              (item.mediaSrc && entry.mediaUrl === item.mediaSrc)
          )
        : undefined;
    const entries: ContextMenuEntry[] = [
      {
        id: `svc-present-${item.id}`,
        label: 'Present',
        icon: <IconPlayerPlay size={14} stroke={2} />,
        disabled: item.kind === 'note',
        onSelect: () => {
          void selectServiceItem(item.id, { presentFirst: true });
        }
      }
    ];
    if (matched_media && (matched_media.kind === 'video' || matched_media.kind === 'audio')) {
      entries.push({
        type: 'checkbox',
        id: `svc-loop-${item.id}`,
        label: 'Loop Playback',
        checked: resolveMediaLoop(matched_media),
        onCheckedChange: (checked) => {
          void setMediaItemLoop(matched_media.id, checked);
        }
      });
    }
    entries.push(
      {
        id: `svc-note-${item.id}`,
        label: 'Edit Note…',
        icon: <IconEdit size={14} stroke={2} />,
        onSelect: () => {
          setEditingNoteItem(item);
          setEditingNoteText(item.note ?? '');
        }
      },
      {
        id: `svc-up-${item.id}`,
        label: 'Move Up',
        icon: <IconArrowUp size={14} stroke={2} />,
        disabled: index === 0,
        onSelect: () => {
          void moveServiceItem(item.id, 'up');
        }
      },
      {
        id: `svc-down-${item.id}`,
        label: 'Move Down',
        icon: <IconArrowDown size={14} stroke={2} />,
        disabled: index >= items.length - 1,
        onSelect: () => {
          void moveServiceItem(item.id, 'down');
        }
      },
      {
        id: `svc-dup-${item.id}`,
        label: 'Duplicate Item',
        icon: <IconCopy size={14} stroke={2} />,
        onSelect: () => {
          void duplicateServiceItem(item.id);
        }
      },
      { type: 'separator', id: `svc-sep-${item.id}` },
      {
        id: `svc-remove-${item.id}`,
        label: 'Remove from Service',
        icon: <IconTrash size={14} stroke={2} />,
        danger: true,
        onSelect: () => {
          void removeServiceItem(item.id);
        }
      }
    );
    return entries;
  };

  const renderBody = () => {
    if (!active_playlist) {
      return (
        <EmptyState
          icon={<IconList size={24} stroke={1.75} />}
          title="No service plan selected"
          description="Create a service playlist or add items from Songs, Bible, or Media."
          action={
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setNewPlaylistName('Sunday Morning Service');
                setNewPlaylistOpen(true);
              }}
            >
              + New Service Plan
            </Button>
          }
        />
      );
    }

    if (items.length === 0) {
      return (
        <EmptyState
          icon={<IconList size={24} stroke={1.75} />}
          title={`${active_playlist.name} is empty`}
          description="Right-click any Song, Bible verse, or Media card to Add to Service."
        />
      );
    }

    return (
      <div className="studio-service-list" data-testid="service-items-list">
        {items.map((item, index) => {
          const is_active = active_service_item_id === item.id;
          const badge = getKindBadge(item);
          const drop_pos =
            drop_target?.index === index && drag_index !== index ? drop_target.position : null;
          const row_class =
            drop_pos === 'before'
              ? 'studio-service-item studio-service-item--drop-before'
              : drop_pos === 'after'
                ? 'studio-service-item studio-service-item--drop-after'
                : 'studio-service-item';

          return (
            <ContextMenu key={item.id} items={buildItemContextMenu(item, index)}>
              <div
                role="button"
                tabIndex={0}
                draggable
                className={row_class}
                data-testid={`service-item-${item.id}`}
                data-kind={item.kind}
                data-active={String(is_active)}
                aria-pressed={is_active}
                onClick={() => {
                  void selectServiceItem(item.id);
                }}
                onDoubleClick={() => {
                  void selectServiceItem(item.id, { presentFirst: true });
                }}
                onKeyDown={(e) => handleItemKeyDown(e, item)}
                onDragStart={(e) => handleDragStart(e, item, index)}
                onDragOver={(e) => handleRowDragOver(e, index)}
                onDrop={(e) => handleRowDrop(e, index)}
                onDragEnd={handleDragEnd}
              >
                <span className={`studio-service-badge ${badge.className}`}>{badge.label}</span>
                <div className="studio-service-item-main">
                  <div className="studio-service-item-title">{item.title}</div>
                  {item.subtitle && <div className="studio-service-item-sub">{item.subtitle}</div>}
                  {item.note && (
                    <div className="studio-service-item-note" title={item.note}>
                      {item.note}
                    </div>
                  )}
                </div>
                {item.kind === 'note' && <span className="studio-service-op-only">Op only</span>}
              </div>
            </ContextMenu>
          );
        })}
      </div>
    );
  };

  return (
    <section
      className={panel_drag_over ? 'studio-panel studio-drop-active' : 'studio-panel'}
      data-testid="panel-service"
      aria-label="Service Plan"
      onDragOver={handlePanelDragOver}
      onDragLeave={handlePanelDragLeave}
      onDrop={handlePanelDrop}
    >
      <div className="studio-panel-header studio-service-header">
        {valid_playlists.length > 0 ? (
          <>
            <h2 className="studio-panel-title">SERVICE PLAN</h2>
            <div className="studio-service-controls-row" data-testid="service-header-controls">
              <Select
                ariaLabel="Select Service Playlist"
                className="studio-service-select"
                value={active_playlist?.id ?? ''}
                options={valid_playlists.map((pl) => ({ value: pl.id, label: pl.name }))}
                onValueChange={(next_id) => {
                  if (next_id) {
                    void openPlaylist(next_id);
                  }
                }}
              />
              <div className="studio-panel-header-actions studio-service-header-actions">
                <IconButton
                  size="sm"
                  className="studio-header-icon-btn"
                  label="New Service Plan"
                  onClick={() => {
                    setNewPlaylistName('Sunday Morning Service');
                    setNewPlaylistOpen(true);
                  }}
                  icon={<IconPlus size={14} stroke={2} />}
                />
                {active_playlist && (
                  <IconButton
                    size="sm"
                    className="studio-header-icon-btn"
                    label="Rename Service Plan"
                    data-testid="service-rename-btn"
                    onClick={() => {
                      setRenamePlaylistName(active_playlist.name);
                      setRenamePlaylistOpen(true);
                    }}
                    icon={<IconEdit size={14} stroke={2} />}
                  />
                )}
                {active_playlist && (
                  <IconButton
                    size="sm"
                    className="studio-header-icon-btn"
                    label="Delete Service Plan"
                    onClick={() => {
                      requestDangerConfirm({
                        title: 'Delete Service Plan',
                        description: `Do you really want to permanently delete "${active_playlist.name}"?`,
                        detail:
                          'This permanently deletes the playlist file from playlists/. Songs, presentations, and media in your library are kept.',
                        confirmLabel: 'Delete Service Plan',
                        onConfirm: () => deletePlaylist(active_playlist.id)
                      });
                    }}
                    icon={<IconTrash size={14} stroke={2} />}
                  />
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="studio-service-title-row">
            <h2 className="studio-panel-title">SERVICE PLAN</h2>
            <div className="studio-panel-header-actions studio-service-header-actions">
              <IconButton
                size="sm"
                className="studio-header-icon-btn"
                label="New Service Plan"
                onClick={() => {
                  setNewPlaylistName('Sunday Morning Service');
                  setNewPlaylistOpen(true);
                }}
                icon={<IconPlus size={14} stroke={2} />}
              />
            </div>
          </div>
        )}
      </div>

      <div className={items.length > 0 ? 'studio-panel-body' : 'studio-panel-body studio-panel-body--center'}>
        {renderBody()}
      </div>

      <div className="studio-panel-footer">
        <div className="studio-service-footer-left">
          <span>{save_status}</span>
          {active_playlist && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setAddNoteOpen(true)}
            >
              + Note
            </Button>
          )}
        </div>
        <span data-testid="service-item-count">
          <Badge tone="neutral">
            {`${items.length} ${items.length === 1 ? 'item' : 'items'}`}
          </Badge>
        </span>
      </div>

      <Modal
        open={rename_playlist_open}
        onOpenChange={setRenamePlaylistOpen}
        title="Rename Service Plan"
        description="Rename is saved cleanly and can be undone with Ctrl+Z."
        footer={
          <div className="studio-modal-footer-actions">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setRenamePlaylistOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="primary"
              type="submit"
              form="rename-service-playlist-form"
              data-testid="service-rename-submit"
              disabled={!rename_playlist_name.trim()}
            >
              Rename
            </Button>
          </div>
        }
      >
        <form id="rename-service-playlist-form" onSubmit={handleRenamePlaylistSubmit}>
          <TextInput
            label="Service Name"
            aria-label="Rename Service Name"
            value={rename_playlist_name}
            onChange={(e) => setRenamePlaylistName(e.target.value)}
            autoFocus
          />
        </form>
      </Modal>

      <Modal
        open={new_playlist_open}
        onOpenChange={setNewPlaylistOpen}
        title="New Service Plan"
        description="Saved as a portable playlist file under playlists/."
        footer={
          <>
            <Button size="sm" variant="secondary" onClick={() => setNewPlaylistOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="primary" type="submit" form="studio-new-service-form">
              Create Service
            </Button>
          </>
        }
      >
        <form id="studio-new-service-form" onSubmit={(e) => void handleCreatePlaylistSubmit(e)}>
          <TextInput
            label="Service Title"
            value={new_playlist_name}
            onChange={(e) => setNewPlaylistName(e.target.value)}
            placeholder="Sunday Morning Service"
            autoFocus
          />
        </form>
      </Modal>

      <Modal
        open={add_note_open}
        onOpenChange={setAddNoteOpen}
        title="Add Operator Note"
        description="Visible only to operators in the Service Plan."
        footer={
          <>
            <Button size="sm" variant="secondary" onClick={() => setAddNoteOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="primary" type="submit" form="studio-add-service-note-form">
              Add Note
            </Button>
          </>
        }
      >
        <form
          id="studio-add-service-note-form"
          className="studio-modal-form"
          onSubmit={(e) => void handleAddNoteSubmit(e)}
        >
          <TextInput
            label="Note Title"
            value={new_note_title}
            onChange={(e) => setNewNoteTitle(e.target.value)}
            placeholder="e.g. Benediction / House Lights"
            autoFocus
          />
          <Textarea
            label="Operator Cue"
            value={new_note_body}
            onChange={(e) => setNewNoteBody(e.target.value)}
            placeholder="Cue details for sound/lights operator..."
            rows={3}
          />
        </form>
      </Modal>

      <Modal
        open={editing_note_item !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditingNoteItem(null);
            setEditingNoteText('');
          }
        }}
        title={editing_note_item ? `Edit Note: ${editing_note_item.title}` : 'Edit Note'}
        description="Operator notes never show on Output windows."
        footer={
          <>
            <Button size="sm" variant="secondary" onClick={() => setEditingNoteItem(null)}>
              Cancel
            </Button>
            <Button size="sm" variant="primary" type="submit" form="studio-edit-service-note-form">
              Save Note
            </Button>
          </>
        }
      >
        <form id="studio-edit-service-note-form" onSubmit={(e) => void handleEditNoteSubmit(e)}>
          <Textarea
            label="Operator Note"
            value={editing_note_text}
            onChange={(e) => setEditingNoteText(e.target.value)}
            placeholder="Acoustic intro, key change, camera cue..."
            rows={3}
            autoFocus
          />
        </form>
      </Modal>
    </section>
  );
}

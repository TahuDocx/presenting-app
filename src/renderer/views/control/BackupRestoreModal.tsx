/**
 * renderer/views/control/BackupRestoreModal -- Manual Backup Library Now & Restore Backup dialog (M33).
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, model/data/reliability, control-store)
 * Invariant: Supports text/JSON-only or +Media `.zip` backups, lists auto-backups, and gates Restore behind ConfirmDangerModal (`alwaysPrompt: true`).
 */
import IconArchive from '@tabler/icons-react/icons/IconArchive';
import IconFolderOpen from '@tabler/icons-react/icons/IconFolderOpen';
import IconHistory from '@tabler/icons-react/icons/IconHistory';
import { useState } from 'react';
import type { BackupArchiveInfo } from '../../../shared/types';
import {
  pickBackupRestoreFileViaIpc,
  pickBackupSavePathViaIpc
} from '../../model/data/reliability';
import { useControlStore } from '../../model/stores/control-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { Badge, Button, Checkbox, EmptyState, Modal, Tabs } from '../ui';
import type { TabItem } from '../ui';

const BACKUP_TABS: TabItem[] = [
  { value: 'backup', label: 'Backup Now' },
  { value: 'restore', label: 'Restore Backup' }
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatBackupDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

/**
 * Modal for `File ▸ Backup Library Now…` and `File ▸ Restore Backup…`.
 */
export function BackupRestoreModal() {
  const modal_mode = useControlStore((s) => s.backupModalMode);
  const backups = useControlStore((s) => s.backups);
  const read_only = useControlStore((s) => s.libraryLock.readOnly);
  const openBackupModal = useControlStore((s) => s.openBackupModal);
  const closeBackupModal = useControlStore((s) => s.closeBackupModal);
  const createBackup = useControlStore((s) => s.createBackup);
  const restoreBackup = useControlStore((s) => s.restoreBackup);
  const requestDangerConfirm = useControlStore((s) => s.requestDangerConfirm);
  const backup_keep_n = useSettingsStore((s) => s.library.backupKeepN);

  const [include_media, setIncludeMedia] = useState(false);
  const [busy, setBusy] = useState(false);

  const active_tab = modal_mode ?? 'backup';

  const handleSaveDefaultBackup = async (): Promise<void> => {
    setBusy(true);
    try {
      await createBackup({ includeMedia: include_media });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAsBackup = async (): Promise<void> => {
    setBusy(true);
    try {
      const picked = await pickBackupSavePathViaIpc();
      if (!picked.ok || !picked.data) {
        return;
      }
      await createBackup({ includeMedia: include_media, destinationPath: picked.data });
    } finally {
      setBusy(false);
    }
  };

  const confirmAndRestore = (target_path: string, display_name: string): void => {
    requestDangerConfirm({
      title: 'Restore Library Backup',
      description: `Do you really want to restore "${display_name}" into your active library?`,
      detail:
        'Songs, presentations, playlists, templates, stage layouts, and library settings from this archive will overwrite matching files. Computer monitor/window settings stay untouched.',
      confirmLabel: 'Restore Backup',
      alwaysPrompt: true,
      onConfirm: async () => {
        setBusy(true);
        try {
          await restoreBackup(target_path);
        } finally {
          setBusy(false);
        }
      }
    });
  };

  const handleBrowseRestore = async (): Promise<void> => {
    const picked = await pickBackupRestoreFileViaIpc();
    if (!picked.ok || !picked.data) {
      return;
    }
    const name = picked.data.split(/[\\/]/).pop() ?? picked.data;
    confirmAndRestore(picked.data, name);
  };

  return (
    <Modal
      open={modal_mode !== null}
      onOpenChange={(open) => {
        if (!open) {
          closeBackupModal();
        }
      }}
      title={active_tab === 'backup' ? 'Backup Library' : 'Restore Library Backup'}
      description="Automatic canonical text/JSON backups also run on every clean close."
      footer={
        <div className="studio-modal-footer-actions">
          <Button size="sm" variant="secondary" onClick={closeBackupModal}>
            Close
          </Button>
          {active_tab === 'backup' ? (
            <>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                data-testid="backup-save-as-btn"
                onClick={() => void handleSaveAsBackup()}
              >
                <IconFolderOpen size={14} stroke={2} />
                Save As…
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={busy}
                data-testid="backup-create-now-btn"
                onClick={() => void handleSaveDefaultBackup()}
              >
                <IconArchive size={14} stroke={2} />
                {busy ? 'Creating…' : 'Backup Now'}
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy || read_only}
              data-testid="backup-browse-zip-btn"
              onClick={() => void handleBrowseRestore()}
            >
              <IconFolderOpen size={14} stroke={2} />
              Browse .zip…
            </Button>
          )}
        </div>
      }
    >
      <div className="studio-backup-modal" data-testid="backup-restore-modal">
        <Tabs
          items={BACKUP_TABS}
          value={active_tab}
          onValueChange={(next) => openBackupModal(next === 'restore' ? 'restore' : 'backup')}
          ariaLabel="Backup or Restore"
        />

        {active_tab === 'backup' ? (
          <div className="studio-backup-panel" data-testid="backup-create-panel">
            <p className="studio-backup-summary">
              Packs canonical songs, presentations, service playlists, templates, stage/confidence
              layouts, shortcuts, and library settings into a portable standard <code>.zip</code>{' '}
              archive. Excludes rebuilt SQLite indexes and bundled Bibles.
            </p>
            <div className="studio-backup-option-card">
              <Checkbox
                label="Include media files (images, videos, audio)"
                checked={include_media}
                onCheckedChange={(checked) => setIncludeMedia(Boolean(checked))}
              />
              <span className="studio-meta-label">
                Unchecked keeps backups tiny and fast (recommended for daily snapshots). Auto
                close-backups retain the newest {backup_keep_n} archives.
              </span>
            </div>
            {backups.length > 0 && (
              <div className="studio-backup-recent-note">
                <IconHistory size={14} stroke={2} />
                <span>
                  Latest backup: <strong>{backups[0].fileName}</strong> (
                  {formatFileSize(backups[0].sizeBytes)})
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="studio-backup-panel" data-testid="backup-restore-panel">
            {read_only && (
              <p className="studio-backup-readonly-note">
                Library is currently read-only. Override the library lock before restoring a backup.
              </p>
            )}
            {backups.length === 0 ? (
              <EmptyState
                icon={<IconArchive size={22} stroke={1.75} />}
                title="No backups in backups folder"
                description="Create a backup now or click Browse .zip… to restore an archive from another location."
              />
            ) : (
              <div className="studio-backup-list" data-testid="backup-archive-list">
                {backups.map((archive: BackupArchiveInfo) => (
                  <div
                    key={archive.filePath}
                    className="studio-backup-row"
                    data-testid={`backup-row-${archive.fileName}`}
                  >
                    <div className="studio-backup-row-copy">
                      <div className="studio-backup-row-name studio-mono">{archive.fileName}</div>
                      <div className="studio-meta-label">
                        {`${formatBackupDate(archive.createdAt)} · ${formatFileSize(archive.sizeBytes)} · ${archive.entryCount} files`}
                      </div>
                    </div>
                    <div className="studio-backup-row-actions">
                      <Badge tone={archive.includeMedia ? 'accent' : 'neutral'}>
                        {archive.includeMedia ? '+ Media' : 'Text/JSON'}
                      </Badge>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy || read_only}
                        data-testid={`backup-restore-${archive.fileName}`}
                        onClick={() => confirmAndRestore(archive.filePath, archive.fileName)}
                      >
                        Restore
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

/**
 * renderer/views/control/ControlRoot -- Top-level Control Studio root window shell.
 * Layer: renderer/views/control  Rank: 6  (composes TitleBar, WorkspaceLayout, PanelRegistry, ToastHost, Modal, and stores)
 * Invariant: Initializes studio settings once on mount, registers all 11 core panels, and wires non-blocking error reporting.
 */
import IconAlertTriangle from '@tabler/icons-react/icons/IconAlertTriangle';
import IconLock from '@tabler/icons-react/icons/IconLock';
import IconVolume from '@tabler/icons-react/icons/IconVolume';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { isClickerRejectedEvent, resolveShortcutAction } from '../../../shared/shortcuts';
import type { AppInfo } from '../../../shared/types';
import { isMacPlatform } from '../../lib/platform';
import { subscribeLibraryLockChanged } from '../../model/data/library';
import { subscribeMediaTranscodeProgress } from '../../model/data/media';
import {
  buildRemoteServiceSnapshot,
  publishRemoteServiceViaIpc,
  subscribeRemoteCommand,
  subscribeRemoteStatus
} from '../../model/data/remote';
import { shouldSuppressShortcut } from '../../model/data/shortcuts';
import { subscribeLibraryChanged } from '../../model/data/songs';
import { subscribeWindowCloseRequested, subscribeWindowsState } from '../../model/data/windows';
import { useControlStore } from '../../model/stores/control-store';
import { useHistoryStore } from '../../model/stores/history-store';
import { useOutputStore } from '../../model/stores/output-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { useToastsStore } from '../../model/stores/toasts-store';
import { buildOutputDeckArrangement, buildOutputDeckSections } from '../../render/group-colors';
import { Button, EmptyState, Modal, ToastHost } from '../ui';
import { BackupRestoreModal } from './BackupRestoreModal';
import { BibleTab } from './BibleTab';
import { ConfirmDangerModal } from './ConfirmDangerModal';
import { EditMode } from './EditMode';
import { InspectorPanel } from './InspectorPanel';
import { MediaTab, MediaTabHeaderActions } from './MediaTab';
import { NewPresentationModal } from './NewPresentationModal';
import { PresentationsTab, PresentationsTabHeaderActions } from './PresentationsTab';
import { PreviewPanel } from './PreviewPanel';
import { QuickEditModal } from './QuickEditModal';
import { QuickSlideBar } from './QuickSlideBar';
import { ServicePanel } from './ServicePanel';
import { SettingsModal } from './SettingsModal';
import { ShortcutsModal } from './ShortcutsModal';
import { SlideEditor } from './SlideEditor';
import { SlidesPanel } from './SlidesPanel';
import { SongsTab, SongsTabHeaderActions } from './SongsTab';
import { StageMode } from './StageMode';
import { TemplatesTab } from './TemplatesTab';
import { TimersTab, TimersTabHeaderActions } from './TimersTab';
import { TitleBar } from './TitleBar';
import { WorkspaceLayout } from './WorkspaceLayout';
import { createPanelRegistry } from './panel-registry';
import type { PanelRegistry } from './panel-registry';
import './studio.css';

export interface ControlRootProps {
  lastShortcut?: string;
  appInfo?: AppInfo | null;
}

function handleRootMouseClick(event: ReactMouseEvent<HTMLDivElement>): void {
  // Pointer clicks (detail > 0) blur action buttons/tabs so Space advances slides instead of re-clicking them.
  if (event.detail <= 0 || !(event.target instanceof HTMLElement)) {
    return;
  }
  const interactive = event.target.closest('button, [role="tab"]');
  if (!(interactive instanceof HTMLElement)) {
    return;
  }
  if (
    interactive.hasAttribute('aria-haspopup') ||
    interactive.getAttribute('role') === 'combobox' ||
    interactive.closest('[role="menu"], [role="listbox"], [role="menubar"]')
  ) {
    return;
  }
  interactive.blur();
}

function buildStudioPanelRegistry(): PanelRegistry {
  return createPanelRegistry([
    {
      id: 'service',
      title: 'Service Plan',
      defaultZone: 'left',
      render: () => <ServicePanel />
    },
    {
      id: 'slides',
      title: 'Slides',
      defaultZone: 'center',
      render: () => <SlidesPanel />
    },
    {
      id: 'preview',
      title: 'Live Preview',
      defaultZone: 'right-top',
      render: () => <PreviewPanel />
    },
    {
      id: 'inspector',
      title: 'Inspector',
      defaultZone: 'right-bottom',
      render: () => <InspectorPanel />
    },
    {
      id: 'songs',
      title: 'Songs',
      defaultZone: 'bottom-bin',
      render: () => <SongsTab />,
      renderHeaderActions: () => <SongsTabHeaderActions />
    },
    {
      id: 'presentations',
      title: 'Presentations',
      defaultZone: 'bottom-bin',
      render: () => <PresentationsTab />,
      renderHeaderActions: () => <PresentationsTabHeaderActions />
    },
    {
      id: 'media',
      title: 'Media',
      defaultZone: 'bottom-bin',
      render: () => <MediaTab />,
      renderHeaderActions: () => <MediaTabHeaderActions />
    },
    {
      id: 'bible',
      title: 'Bible',
      defaultZone: 'bottom-bin',
      render: () => <BibleTab />
    },
    {
      id: 'audio',
      title: 'Audio',
      defaultZone: 'bottom-bin',
      render: () => (
        <div data-testid="bottom-panel-audio">
          <EmptyState
            icon={<IconVolume size={24} stroke={1.75} />}
            title="Audio Bin"
            description="Background audio deck and fade controls connect in M12."
          />
        </div>
      )
    },
    {
      id: 'templates',
      title: 'Templates',
      defaultZone: 'bottom-bin',
      render: () => <TemplatesTab />
    },
    {
      id: 'timers',
      title: 'Timers',
      defaultZone: 'bottom-bin',
      render: () => <TimersTab />,
      renderHeaderActions: () => <TimersTabHeaderActions />
    }
  ]);
}

/**
 * Mount the Control Studio window root with integrated TitleBar, ProPresenter workspace,
 * mode views, non-blocking ToastHost, and Error Log modal.
 * Side effect: initializes studio settings via IPC and dispatches the stored `shortcuts.json` keymap on window keydown
 * (suppressed while typing, recording, inside dialogs, or in arrow/Space-owning widgets).
 */
export function ControlRoot({ lastShortcut = 'None', appInfo = null }: ControlRootProps) {
  const mode = useControlStore((s) => s.mode);
  const edit_mode_target = useControlStore((s) => s.editModeTarget);
  const library_lock = useControlStore((s) => s.libraryLock);
  const overrideLibraryLock = useControlStore((s) => s.overrideLibraryLock);
  const recovery_snapshot = useControlStore((s) => s.recoverySnapshot);
  const has_checked_recovery = useControlStore((s) => s.hasCheckedRecovery);
  const resumeRecoveredSession = useControlStore((s) => s.resumeRecoveredSession);
  const dismissRecoverySession = useControlStore((s) => s.dismissRecoverySession);
  const active_playlist_id = useControlStore((s) => s.activePlaylist?.id ?? null);
  const active_service_item_id = useControlStore((s) => s.activeServiceItemId);
  const active_deck = useControlStore((s) => s.activeDeck);
  const active_song = useControlStore((s) => s.activeSong);
  const section_types = useControlStore((s) => s.sectionTypes);
  const active_slide_index = useControlStore((s) => s.activeSlideIndex);
  const toasts = useToastsStore((s) => s.toasts);
  const error_log = useToastsStore((s) => s.errorLog);
  const dismissToast = useToastsStore((s) => s.dismissToast);
  const output_rev = useOutputStore((s) => s.outputState.rev);
  const audio_state = useOutputStore((s) => s.outputState.audio);
  const [error_log_open, setErrorLogOpen] = useState(false);
  const audio_host_ref = useRef<HTMLAudioElement | null>(null);

  const panel_registry = useMemo(() => buildStudioPanelRegistry(), []);

  useEffect(() => {
    void useControlStore.getState().initializeStudio();
  }, []);

  // Flush any pending debounced Service Plan autosave before the window unloads.
  useEffect(() => {
    const handleBeforeUnload = (): void => {
      void useControlStore.getState().flushPendingAutosave();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  // Persist lightweight session.recovery.json on live OutputState / playlist transitions (only after startup recovery check).
  useEffect(() => {
    if (!has_checked_recovery || recovery_snapshot !== null) {
      return;
    }
    if (output_rev === 0 && !active_playlist_id) {
      return;
    }
    const timer = setTimeout(() => {
      void useControlStore.getState().saveRecoverySnapshotNow();
    }, 350);
    return () => {
      clearTimeout(timer);
    };
  }, [
    has_checked_recovery,
    recovery_snapshot,
    output_rev,
    active_playlist_id,
    active_service_item_id,
    active_slide_index
  ]);

  useEffect(() => {
    return subscribeMediaTranscodeProgress((progress) => {
      useControlStore.getState().handleMediaTranscodeProgress(progress);
    });
  }, []);

  useEffect(() => {
    return subscribeLibraryChanged((change) => {
      void useControlStore.getState().handleLibraryChanged(change);
    });
  }, []);

  useEffect(() => {
    return subscribeLibraryLockChanged((status) => {
      useControlStore.getState().handleLibraryLockChanged(status);
    });
  }, []);

  useEffect(() => {
    return subscribeWindowsState((window_state) => {
      useControlStore.getState().handleWindowsState(window_state);
      if (window_state.output || window_state.stage || window_state.confidence) {
        void useControlStore.getState().loadDisplays();
      }
    });
  }, []);

  useEffect(() => {
    return subscribeWindowCloseRequested(() => {
      useControlStore.getState().requestAppClosePrompt();
    });
  }, []);

  useEffect(() => {
    const sections = buildOutputDeckSections(active_deck, section_types, active_slide_index);
    const arrangement =
      active_deck?.kind === 'song' && active_song && active_deck.id === active_song.slug
        ? buildOutputDeckArrangement(active_song, section_types, library_lock.readOnly)
        : null;
    useOutputStore.getState().setDeckSections(sections, arrangement);
  }, [active_deck, active_song, section_types, active_slide_index, library_lock.readOnly]);

  useEffect(() => {
    return subscribeRemoteStatus((status) => {
      useControlStore.getState().handleRemoteStatus(status);
    });
  }, []);

  useEffect(() => {
    return subscribeRemoteCommand((command) => {
      void useControlStore.getState().handleRemoteCommand(command);
    });
  }, []);

  // M19: publish the service plan (and live item) to phone remotes whenever either changes.
  useEffect(() => {
    let published = false;
    let last_playlist: unknown = null;
    let last_item_id: string | null = null;
    const publish = (): void => {
      const { activePlaylist, activeServiceItemId } = useControlStore.getState();
      if (published && activePlaylist === last_playlist && activeServiceItemId === last_item_id) {
        return;
      }
      published = true;
      last_playlist = activePlaylist;
      last_item_id = activeServiceItemId;
      void publishRemoteServiceViaIpc(
        buildRemoteServiceSnapshot(activePlaylist, activeServiceItemId)
      );
    };
    publish();
    return useControlStore.subscribe(publish);
  }, []);

  useEffect(() => {
    const audio_el = audio_host_ref.current;
    if (!audio_el) {
      return;
    }
    audio_el.volume = Math.min(1, Math.max(0, audio_state.volume));
    audio_el.loop = Boolean(audio_state.loop);
    const current_src = audio_el.getAttribute('src');
    if (!audio_state.src || audio_state.status === 'idle') {
      if (current_src) {
        if (!audio_el.paused) {
          audio_el.pause();
        }
        audio_el.removeAttribute('src');
        audio_el.load();
      }
      return;
    }
    if (current_src !== audio_state.src) {
      audio_el.src = audio_state.src;
    }
    if (audio_state.status === 'playing') {
      void audio_el.play().catch(() => {});
    } else if (!audio_el.paused) {
      audio_el.pause();
    }
  }, [audio_state.src, audio_state.status, audio_state.volume, audio_state.loop]);

  useEffect(() => {
    useControlStore.getState().setLastShortcut(lastShortcut);
  }, [lastShortcut]);

  useEffect(() => {
    const is_mac = isMacPlatform(appInfo?.platform);

    // Presenter Clicker Rejection tier 1: capture-phase filter ignores configured clicker keys
    // everywhere while enabled (except while the Settings Detect recorder is capturing keys).
    const handleClickerCapture = (event: KeyboardEvent): void => {
      const store = useControlStore.getState();
      if (store.clickerDetectActive) {
        return;
      }
      const clicker_cfg = useSettingsStore.getState().library.clickerRejection;
      if (!isClickerRejectedEvent(clicker_cfg, event, is_mac)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      store.flashClickerIgnored();
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || shouldSuppressShortcut(event)) {
        return;
      }

      const primary_mod = is_mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
      const lower_key = event.key.toLowerCase();

      // Open New Presentation modal (Ctrl/Cmd+Shift+N) outside editable inputs.
      if (primary_mod && !event.altKey && event.shiftKey && lower_key === 'n') {
        event.preventDefault();
        useControlStore.getState().openNewPresentationModal();
        return;
      }

      // Open Settings modal (Ctrl/Cmd+,) outside editable inputs.
      if (primary_mod && !event.altKey && !event.shiftKey && event.key === ',') {
        event.preventDefault();
        useControlStore.getState().openSettingsModal('general');
        return;
      }

      // Focus library search (/ or Ctrl/Cmd+F) outside editable inputs (never browser find).
      const is_slash_focus =
        !event.ctrlKey && !event.metaKey && !event.altKey && event.key === '/';
      const is_find_focus =
        primary_mod && !event.altKey && !event.shiftKey && lower_key === 'f';
      if (is_slash_focus || is_find_focus) {
        event.preventDefault();
        const layout = useSettingsStore.getState().machine.workspaceLayout;
        const target_tab =
          layout.activeBottomTab === 'presentations' ? 'presentations' : 'songs';
        if (layout.bottomBinCollapsed || layout.activeBottomTab !== target_tab) {
          void useControlStore.getState().setBottomTab(target_tab);
        }
        window.requestAnimationFrame(() => {
          const selector =
            target_tab === 'presentations'
              ? '[data-testid="presentations-search-input"]'
              : '[data-testid="library-search-input"]';
          const input = document.querySelector<HTMLInputElement>(selector);
          input?.focus();
          input?.select();
        });
        return;
      }

      // Global Undo / Redo (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y) outside editable inputs.
      if (primary_mod && !event.altKey && lower_key === 'z') {
        const history = useHistoryStore.getState();
        if (event.shiftKey) {
          if (history.canRedo) {
            event.preventDefault();
            void history.redo();
          }
        } else if (history.canUndo) {
          event.preventDefault();
          void history.undo();
        }
        return;
      }
      if (!is_mac && event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && lower_key === 'y') {
        const history = useHistoryStore.getState();
        if (history.canRedo) {
          event.preventDefault();
          void history.redo();
        }
        return;
      }

      const store = useControlStore.getState();
      const action_id = resolveShortcutAction(store.shortcuts, event, is_mac);
      if (!action_id) {
        return;
      }
      event.preventDefault();
      store.dispatchShortcutAction(action_id);
    };

    window.addEventListener('keydown', handleClickerCapture, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleClickerCapture, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [appInfo?.platform]);

  return (
    <div
      className="studio-root"
      data-testid="studio-root"
      onClick={handleRootMouseClick}
      onContextMenu={(event) => event.preventDefault()}
    >
      <TitleBar appInfo={appInfo} onOpenErrorLog={() => setErrorLogOpen(true)} />

      {library_lock.readOnly && (
        <div
          className="studio-lock-banner"
          role="status"
          data-testid="library-lock-banner"
          data-stale={String(library_lock.stale)}
        >
          <div className="studio-lock-banner-text">
            <IconLock size={14} stroke={2} />
            <span>
              {library_lock.stale
                ? 'Library opened read-only — stale library.lock found'
                : 'Library opened read-only — locked by another instance'}
              {library_lock.holder
                ? ` (${library_lock.holder.user}@${library_lock.holder.host}, PID ${library_lock.holder.pid})`
                : ''}
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            data-testid="library-lock-override-btn"
            onClick={() => void overrideLibraryLock()}
          >
            Override Lock
          </Button>
        </div>
      )}

      {recovery_snapshot && (
        <div
          className="studio-recovery-banner"
          role="status"
          data-testid="crash-recovery-banner"
        >
          <div className="studio-lock-banner-text">
            <IconAlertTriangle size={14} stroke={2} />
            <span>
              Previous session ended unexpectedly
              {recovery_snapshot.outputState.content.title
                ? ` — last live: "${recovery_snapshot.outputState.content.title}"`
                : recovery_snapshot.outputState.content.lines[0]
                  ? ` — last live: "${recovery_snapshot.outputState.content.lines[0]}"`
                  : ''}
            </span>
          </div>
          <div className="studio-recovery-banner-actions">
            <Button
              size="sm"
              variant="primary"
              data-testid="recovery-resume-btn"
              onClick={() => void resumeRecoveredSession()}
            >
              Resume Last Output
            </Button>
            <Button
              size="sm"
              variant="secondary"
              data-testid="recovery-dismiss-btn"
              onClick={() => void dismissRecoverySession()}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {mode === 'show' && <WorkspaceLayout panelRegistry={panel_registry} />}
      {mode === 'edit' && (
        <main className="studio-mode-shell studio-mode-shell--full" data-testid="mode-view-edit">
          {edit_mode_target === 'slide' ? <SlideEditor /> : <EditMode />}
        </main>
      )}
      {mode === 'stage' && (
        <main className="studio-mode-shell studio-mode-shell--full" data-testid="mode-view-stage">
          <StageMode />
        </main>
      )}

      <ToastHost toasts={toasts} onDismiss={dismissToast} />
      <audio
        ref={audio_host_ref}
        data-testid="control-audio-host"
        style={{ display: 'none' }}
        onEnded={() => {
          const current_audio = useOutputStore.getState().outputState.audio;
          if (!current_audio.loop && current_audio.status === 'playing') {
            useOutputStore.getState().setOutput({
              audio: { ...current_audio, status: 'idle' }
            });
          }
        }}
      />
      <ShortcutsModal />
      <QuickEditModal />
      <NewPresentationModal />
      <QuickSlideBar />
      <SettingsModal />
      <BackupRestoreModal />
      <ConfirmDangerModal />

      <Modal
        open={error_log_open}
        onOpenChange={setErrorLogOpen}
        title="Error Log"
        description="Non-blocking operational errors recorded in this session."
        footer={
          <Button variant="secondary" size="sm" onClick={() => setErrorLogOpen(false)}>
            Close
          </Button>
        }
      >
        {error_log.length === 0 ? (
          <EmptyState
            title="No errors recorded"
            description="All IPC and storage operations succeeded."
          />
        ) : (
          <div className="studio-error-log-list">
            {error_log.map((entry) => (
              <div key={entry.id} className="studio-error-log-entry">
                <div className="studio-error-log-time studio-mono">{entry.timestamp}</div>
                <div>{entry.title}</div>
                {entry.detail && <div className="studio-meta-label">{entry.detail}</div>}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}

/**
 * renderer/views/control/ControlRoot -- Top-level Control Studio root window shell.
 * Layer: renderer/views/control  Rank: 6  (composes TitleBar, WorkspaceLayout, PanelRegistry, ToastHost, Modal, and stores)
 * Invariant: Initializes studio settings once on mount, registers all 10 core panels, and wires non-blocking error reporting.
 */
import IconClock from '@tabler/icons-react/icons/IconClock';
import IconTemplate from '@tabler/icons-react/icons/IconTemplate';
import IconVolume from '@tabler/icons-react/icons/IconVolume';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AppInfo } from '../../../shared/types';
import { subscribeMediaTranscodeProgress } from '../../model/data/media';
import { useControlStore } from '../../model/stores/control-store';
import { useOutputStore } from '../../model/stores/output-store';
import { useToastsStore } from '../../model/stores/toasts-store';
import { Button, EmptyState, Modal, ToastHost } from '../ui';
import { BibleTab } from './BibleTab';
import { InspectorPanel } from './InspectorPanel';
import { LibraryPanel } from './LibraryPanel';
import { MediaTab } from './MediaTab';
import { PreviewPanel } from './PreviewPanel';
import { ServicePanel } from './ServicePanel';
import { SlidesPanel } from './SlidesPanel';
import { TitleBar } from './TitleBar';
import { WorkspaceLayout } from './WorkspaceLayout';
import { createPanelRegistry } from './panel-registry';
import type { PanelRegistry } from './panel-registry';
import './studio.css';

export interface ControlRootProps {
  lastShortcut?: string;
  appInfo?: AppInfo | null;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag_name = target.tagName.toLowerCase();
  return (
    tag_name === 'input' ||
    tag_name === 'textarea' ||
    tag_name === 'select' ||
    target.isContentEditable
  );
}

function isArrowNavigationTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return Boolean(
    target.closest(
      '[role="tablist"], [role="menubar"], [role="menu"], [role="listbox"], [role="radiogroup"], [role="separator"], [role="slider"]'
    )
  );
}

function isSpaceActivationTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return Boolean(
    target.closest(
      'button, a[href], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="checkbox"], [role="switch"], [role="radio"], [role="option"], [role="combobox"], [role="tab"]'
    )
  );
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
      id: 'library',
      title: 'Libraries',
      defaultZone: 'left-top',
      render: () => <LibraryPanel />
    },
    {
      id: 'service',
      title: 'Service Plan',
      defaultZone: 'left-bottom',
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
      id: 'media',
      title: 'Media',
      defaultZone: 'bottom-bin',
      render: () => <MediaTab />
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
      render: () => (
        <div data-testid="bottom-panel-templates">
          <EmptyState
            icon={<IconTemplate size={24} stroke={1.75} />}
            title="Templates Bin"
            description="Reusable slide templates and style presets connect in M10."
          />
        </div>
      )
    },
    {
      id: 'timers',
      title: 'Timers',
      defaultZone: 'bottom-bin',
      render: () => (
        <div data-testid="bottom-panel-timers">
          <EmptyState
            icon={<IconClock size={24} stroke={1.75} />}
            title="Timers Bin"
            description="Countdown, elapsed, and clock anchors connect in M18."
          />
        </div>
      )
    }
  ]);
}

/**
 * Mount the Control Studio window root with integrated TitleBar, ProPresenter workspace,
 * mode views, non-blocking ToastHost, and Error Log modal.
 * Side effect: initializes studio settings via IPC and binds M1 menu accelerators (`Ctrl/Cmd+J`, `F2`-`F4`).
 */
export function ControlRoot({ lastShortcut = 'None', appInfo = null }: ControlRootProps) {
  const mode = useControlStore((s) => s.mode);
  const toasts = useToastsStore((s) => s.toasts);
  const error_log = useToastsStore((s) => s.errorLog);
  const dismissToast = useToastsStore((s) => s.dismissToast);
  const audio_state = useOutputStore((s) => s.outputState.audio);
  const [error_log_open, setErrorLogOpen] = useState(false);
  const audio_host_ref = useRef<HTMLAudioElement | null>(null);

  const panel_registry = useMemo(() => buildStudioPanelRegistry(), []);

  useEffect(() => {
    void useControlStore.getState().initializeStudio();
  }, []);

  useEffect(() => {
    return subscribeMediaTranscodeProgress((progress) => {
      useControlStore.getState().handleMediaTranscodeProgress(progress);
    });
  }, []);

  useEffect(() => {
    const audio_el = audio_host_ref.current;
    if (!audio_el) {
      return;
    }
    audio_el.volume = Math.min(1, Math.max(0, audio_state.volume));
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
  }, [audio_state.src, audio_state.status, audio_state.volume]);

  useEffect(() => {
    useControlStore.getState().setLastShortcut(lastShortcut);
  }, [lastShortcut]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.repeat || isEditableTarget(event.target)) {
        return;
      }
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey) {
        if (event.key.toLowerCase() === 'j') {
          event.preventDefault();
          void useControlStore.getState().toggleBottomBin();
        } else if (event.key.toLowerCase() === 'n') {
          event.preventDefault();
          useControlStore.getState().openNewSongModal();
        }
        return;
      }
      if (!event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
        if (event.key === 'F2') {
          event.preventDefault();
          useControlStore.getState().toggleOutputWindow('output');
        } else if (event.key === 'F3') {
          event.preventDefault();
          useControlStore.getState().toggleOutputWindow('stage');
        } else if (event.key === 'F4') {
          event.preventDefault();
          useControlStore.getState().toggleOutputWindow('confidence');
        } else if (
          event.key === 'ArrowLeft' &&
          !event.defaultPrevented &&
          !isArrowNavigationTarget(event.target)
        ) {
          event.preventDefault();
          useControlStore.getState().stepSlide('prev');
        } else if (
          event.key === 'ArrowRight' &&
          !event.defaultPrevented &&
          !isArrowNavigationTarget(event.target)
        ) {
          event.preventDefault();
          useControlStore.getState().stepSlide('next');
        } else if (
          (event.key === ' ' || event.code === 'Space') &&
          !event.defaultPrevented &&
          !isSpaceActivationTarget(event.target)
        ) {
          event.preventDefault();
          useControlStore.getState().stepSlide('next');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <div
      className="studio-root"
      data-testid="studio-root"
      onClick={handleRootMouseClick}
      onContextMenu={(event) => event.preventDefault()}
    >
      <TitleBar appInfo={appInfo} onOpenErrorLog={() => setErrorLogOpen(true)} />

      {mode === 'show' && <WorkspaceLayout panelRegistry={panel_registry} />}
      {mode === 'edit' && (
        <main className="studio-mode-shell" data-testid="mode-view-edit">
          <EmptyState
            title="Edit Mode"
            description="Template editor and Rich Slide Editor arrive in M9 and M23."
          />
        </main>
      )}
      {mode === 'stage' && (
        <main className="studio-mode-shell" data-testid="mode-view-stage">
          <EmptyState
            title="Stage Layout Mode"
            description="Stage display designer arrives in M14."
          />
        </main>
      )}

      <ToastHost toasts={toasts} onDismiss={dismissToast} />
      <audio ref={audio_host_ref} data-testid="control-audio-host" style={{ display: 'none' }} />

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
          <EmptyState title="No errors recorded" description="All IPC and storage operations succeeded." />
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

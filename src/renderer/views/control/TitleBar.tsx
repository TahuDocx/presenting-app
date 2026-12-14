/**
 * renderer/views/control/TitleBar -- Integrated 36px dark/light studio titlebar and menubar.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/* and model/stores/*)
 * Invariant: Platform-adaptive window controls (macOS traffic-light inset vs Win/Linux buttons); drag/no-drag regions clean.
 */
import IconAlertTriangle from '@tabler/icons-react/icons/IconAlertTriangle';
import IconMinus from '@tabler/icons-react/icons/IconMinus';
import IconMoon from '@tabler/icons-react/icons/IconMoon';
import IconSquare from '@tabler/icons-react/icons/IconSquare';
import IconSun from '@tabler/icons-react/icons/IconSun';
import IconX from '@tabler/icons-react/icons/IconX';
import { useEffect, useMemo } from 'react';
import type { PresenterBridge } from '../../../shared/ipc';
import { formatShortcutLabel } from '../../../shared/shortcuts';
import type { AppInfo, ShortcutActionId, StudioMode } from '../../../shared/types';
import { isMacPlatform } from '../../lib/platform';
import { useControlStore } from '../../model/stores/control-store';
import { useHistoryStore } from '../../model/stores/history-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { useToastsStore } from '../../model/stores/toasts-store';
import { Badge, Button, Divider, IconButton, Menubar, Tabs } from '../ui';
import type { MenubarMenuSpec, TabItem } from '../ui';
import { RemotePopover } from './RemotePopover';

export interface TitleBarProps {
  platformOverride?: string;
  appInfo?: AppInfo | null;
  onOpenErrorLog?: () => void;
}

const AUTO_OUTPUT_DISPLAY = '__auto__';

const MODE_TABS: TabItem[] = [
  { value: 'show', label: 'Show' },
  { value: 'edit', label: 'Edit' },
  { value: 'stage', label: 'Stage' }
];

function getPresenter(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

/**
 * Render the 36px integrated desktop titlebar with File..Help Menubar, Show/Edit/Stage switcher,
 * Output/Stage/Confidence toggles, theme switcher, and platform-native window controls.
 * Side effect: invokes window control, settings theme, output state, and forced error IPC via stores/bridge.
 */
export function TitleBar({ platformOverride, appInfo = null, onOpenErrorLog }: TitleBarProps) {
  const mode = useControlStore((s) => s.mode);
  const outputs_open = useControlStore((s) => s.outputsOpen);
  const setMode = useControlStore((s) => s.setMode);
  const toggleBottomBin = useControlStore((s) => s.toggleBottomBin);
  const toggleTheme = useControlStore((s) => s.toggleTheme);
  const toggleOutputWindow = useControlStore((s) => s.toggleOutputWindow);
  const displays = useControlStore((s) => s.displays);
  const loadDisplays = useControlStore((s) => s.loadDisplays);
  const setOutputDisplay = useControlStore((s) => s.setOutputDisplay);
  const setStageDisplay = useControlStore((s) => s.setStageDisplay);
  const setConfidenceDisplay = useControlStore((s) => s.setConfidenceDisplay);
  const openNewSongModal = useControlStore((s) => s.openNewSongModal);
  const openNewPresentationModal = useControlStore((s) => s.openNewPresentationModal);
  const triggerForcedIpcError = useControlStore((s) => s.triggerForcedIpcError);
  const shortcuts = useControlStore((s) => s.shortcuts);
  const setShortcutsModalOpen = useControlStore((s) => s.setShortcutsModalOpen);
  const openSettingsModal = useControlStore((s) => s.openSettingsModal);
  const setRemotePopoverOpen = useControlStore((s) => s.setRemotePopoverOpen);
  const openBackupModal = useControlStore((s) => s.openBackupModal);
  const clicker_ignored_visible = useControlStore((s) => s.clickerIgnoredVisible);
  const dispatchShortcutAction = useControlStore((s) => s.dispatchShortcutAction);
  const theme = useSettingsStore((s) => s.library.theme);
  const clicker_rejection_enabled = useSettingsStore((s) => s.library.clickerRejection.enabled);
  const output_monitor = useSettingsStore((s) => s.machine.outputMonitor);
  const stage_monitor = useSettingsStore((s) => s.machine.stageMonitor);
  const confidence_monitor = useSettingsStore((s) => s.machine.confidenceMonitor);
  const error_log = useToastsStore((s) => s.errorLog);
  const can_undo = useHistoryStore((s) => s.canUndo);
  const can_redo = useHistoryStore((s) => s.canRedo);
  const undo_label = useHistoryStore((s) => s.undoLabel);
  const redo_label = useHistoryStore((s) => s.redoLabel);
  const undoHistory = useHistoryStore((s) => s.undo);
  const redoHistory = useHistoryStore((s) => s.redo);

  useEffect(() => {
    if (outputs_open.output || outputs_open.stage || outputs_open.confidence) {
      void loadDisplays();
    }
  }, [outputs_open.output, outputs_open.stage, outputs_open.confidence, loadDisplays]);

  const is_mac = isMacPlatform(platformOverride ?? appInfo?.platform);
  const mod_key = is_mac ? 'Cmd' : 'Ctrl';

  const menus: MenubarMenuSpec[] = useMemo(() => {
    // Menu badges show the first live binding so rebinding in the Shortcut Recorder updates menus too.
    const keyFor = (action_id: ShortcutActionId): string | undefined => {
      const binding = shortcuts.bindings[action_id][0];
      return binding ? formatShortcutLabel(binding, is_mac) : undefined;
    };
    return [
      {
        id: 'file',
        label: 'File',
        items: [
          {
            id: 'file-new-song',
            label: 'New Song',
            shortcut: keyFor('newSong'),
            onSelect: () => {
              openNewSongModal();
            }
          },
          {
            id: 'file-new-presentation',
            label: 'New Presentation',
            shortcut: `${mod_key}+Shift+N`,
            onSelect: () => {
              openNewPresentationModal();
            }
          },
          { type: 'separator', id: 'file-sep-backup' },
          {
            id: 'file-backup-now',
            label: 'Backup Library Now…',
            onSelect: () => {
              openBackupModal('backup');
            }
          },
          {
            id: 'file-restore-backup',
            label: 'Restore Backup…',
            onSelect: () => {
              openBackupModal('restore');
            }
          },
          { type: 'separator', id: 'file-sep-1' },
          {
            id: 'file-settings',
            label: 'Settings…',
            shortcut: `${mod_key}+,`,
            onSelect: () => {
              openSettingsModal('general');
            }
          },
          { type: 'separator', id: 'file-sep-2' },
          {
            id: 'file-close-window',
            label: 'Close Window',
            onSelect: () => {
              void getPresenter()?.closeWindow();
            }
          }
        ]
      },
      {
        id: 'edit',
        label: 'Edit',
        items: [
          {
            id: 'edit-undo',
            label: undo_label ? `Undo ${undo_label}` : 'Undo',
            shortcut: `${mod_key}+Z`,
            disabled: !can_undo,
            onSelect: () => {
              void undoHistory();
            }
          },
          {
            id: 'edit-redo',
            label: redo_label ? `Redo ${redo_label}` : 'Redo',
            shortcut: `${mod_key}+Shift+Z`,
            disabled: !can_redo,
            onSelect: () => {
              void redoHistory();
            }
          },
          { type: 'separator', id: 'edit-sep-1' },
          {
            id: 'edit-keyboard-shortcuts',
            label: 'Keyboard Shortcuts…',
            onSelect: () => {
              setShortcutsModalOpen(true);
            }
          }
        ]
      },
      {
        id: 'view',
        label: 'View',
        items: [
          {
            id: 'view-show-mode',
            label: 'Show Mode',
            onSelect: () => {
              setMode('show');
            }
          },
          {
            id: 'view-edit-mode',
            label: 'Edit Mode',
            onSelect: () => {
              setMode('edit');
            }
          },
          {
            id: 'view-stage-mode',
            label: 'Stage Mode',
            onSelect: () => {
              setMode('stage');
            }
          },
          { type: 'separator', id: 'view-sep-1' },
          {
            id: 'view-toggle-bottom-bin',
            label: 'Toggle Bottom Bin',
            shortcut: keyFor('toggleBottomBin'),
            onSelect: () => {
              void toggleBottomBin();
            }
          },
          {
            id: 'view-toggle-theme',
            label: 'Toggle Theme',
            onSelect: () => {
              void toggleTheme();
            }
          }
        ]
      },
      {
        id: 'presentation',
        label: 'Presentation',
        items: [
          {
            id: 'pres-clear',
            label: 'Clear',
            shortcut: keyFor('toggleClear'),
            onSelect: () => {
              dispatchShortcutAction('toggleClear');
            }
          },
          {
            id: 'pres-black',
            label: 'Black',
            shortcut: keyFor('toggleBlack'),
            onSelect: () => {
              dispatchShortcutAction('toggleBlack');
            }
          },
          {
            id: 'pres-logo',
            label: 'Logo',
            shortcut: keyFor('toggleLogo'),
            onSelect: () => {
              dispatchShortcutAction('toggleLogo');
            }
          },
          { type: 'separator', id: 'pres-sep-1' },
          {
            id: 'pres-clear-all',
            label: 'Clear All',
            shortcut: keyFor('clearAll'),
            danger: true,
            onSelect: () => {
              dispatchShortcutAction('clearAll');
            }
          }
        ]
      },
      {
        id: 'window',
        label: 'Window',
        items: [
          {
            id: 'win-toggle-output',
            label: 'Toggle Output',
            shortcut: keyFor('toggleOutputWindow'),
            onSelect: () => {
              toggleOutputWindow('output');
            }
          },
          {
            id: 'win-output-display',
            type: 'submenu',
            label: 'Output Display',
            items: [
              {
                id: 'win-output-display-radio',
                type: 'radio-group',
                value: output_monitor ?? AUTO_OUTPUT_DISPLAY,
                onValueChange: (next_value) => {
                  void setOutputDisplay(next_value === AUTO_OUTPUT_DISPLAY ? null : next_value);
                },
                options: [
                  { value: AUTO_OUTPUT_DISPLAY, label: 'Automatic' },
                  ...displays.map((display) => ({
                    value: display.id,
                    label: display.label
                  }))
                ]
              }
            ]
          },
          { type: 'separator', id: 'win-sep-1' },
          {
            id: 'win-toggle-stage',
            label: 'Toggle Stage',
            shortcut: keyFor('toggleStageWindow'),
            onSelect: () => {
              toggleOutputWindow('stage');
            }
          },
          {
            id: 'win-stage-display',
            type: 'submenu',
            label: 'Stage Display',
            items: [
              {
                id: 'win-stage-display-radio',
                type: 'radio-group',
                value: stage_monitor ?? AUTO_OUTPUT_DISPLAY,
                onValueChange: (next_value) => {
                  void setStageDisplay(next_value === AUTO_OUTPUT_DISPLAY ? null : next_value);
                },
                options: [
                  { value: AUTO_OUTPUT_DISPLAY, label: 'Automatic' },
                  ...displays.map((display) => ({
                    value: display.id,
                    label: display.label
                  }))
                ]
              }
            ]
          },
          { type: 'separator', id: 'win-sep-2' },
          {
            id: 'win-toggle-confidence',
            label: 'Toggle Confidence',
            shortcut: keyFor('toggleConfidenceWindow'),
            onSelect: () => {
              toggleOutputWindow('confidence');
            }
          },
          {
            id: 'win-confidence-display',
            type: 'submenu',
            label: 'Confidence Display',
            items: [
              {
                id: 'win-confidence-display-radio',
                type: 'radio-group',
                value: confidence_monitor ?? AUTO_OUTPUT_DISPLAY,
                onValueChange: (next_value) => {
                  void setConfidenceDisplay(next_value === AUTO_OUTPUT_DISPLAY ? null : next_value);
                },
                options: [
                  { value: AUTO_OUTPUT_DISPLAY, label: 'Automatic' },
                  ...displays.map((display) => ({
                    value: display.id,
                    label: display.label
                  }))
                ]
              }
            ]
          },
          { type: 'separator', id: 'win-sep-3' },
          {
            id: 'win-wireless-remote',
            label: 'Wireless Phone Remote…',
            onSelect: () => {
              setRemotePopoverOpen(true);
            }
          }
        ]
      },
      {
        id: 'help',
        label: 'Help',
        items: [
          {
            id: 'help-error-log',
            label: 'Error Log...',
            onSelect: () => {
              onOpenErrorLog?.();
            }
          },
          {
            id: 'help-force-ipc-error',
            label: 'Force IPC Error Test',
            onSelect: () => {
              void triggerForcedIpcError();
            }
          }
        ]
      }
    ];
  }, [
    can_redo,
    can_undo,
    confidence_monitor,
    dispatchShortcutAction,
    displays,
    is_mac,
    mod_key,
    onOpenErrorLog,
    openNewPresentationModal,
    openNewSongModal,
    openSettingsModal,
    output_monitor,
    redo_label,
    redoHistory,
    setConfidenceDisplay,
    setMode,
    setOutputDisplay,
    setRemotePopoverOpen,
    setShortcutsModalOpen,
    setStageDisplay,
    shortcuts,
    stage_monitor,
    toggleBottomBin,
    toggleOutputWindow,
    toggleTheme,
    triggerForcedIpcError,
    undo_label,
    undoHistory
  ]);

  return (
    <header
      className={
        is_mac
          ? 'studio-titlebar studio-drag-region'
          : 'studio-titlebar studio-titlebar--win studio-drag-region'
      }
      data-testid="studio-titlebar"
    >
      <div className="studio-titlebar-left">
        {is_mac && <div className="studio-macos-inset" data-testid="macos-traffic-inset" />}
        <span className="studio-monogram" aria-hidden="true">
          P
        </span>
        <div className="studio-no-drag">
          <Menubar
            menus={menus}
            ariaLabel="Application Menu"
            onValueChange={(value) => {
              if (value === 'window') {
                void loadDisplays();
              }
            }}
          />
        </div>
      </div>

      <div className="studio-titlebar-center">
        <div className="studio-no-drag" data-testid="mode-switcher">
          <Tabs
            className="studio-mode-tabs"
            items={MODE_TABS}
            value={mode}
            onValueChange={(next_value) => setMode(next_value as StudioMode)}
            variant="pill"
            ariaLabel="Studio Mode"
          />
        </div>
      </div>

      <div className="studio-titlebar-right studio-no-drag">
        {clicker_rejection_enabled && (
          <Button
            size="sm"
            variant="ghost"
            className="studio-clicker-indicator"
            data-testid="clicker-indicator"
            data-flashing={String(clicker_ignored_visible)}
            onClick={() => openSettingsModal('clicker')}
          >
            <Badge tone={clicker_ignored_visible ? 'warning' : 'neutral'}>
              {clicker_ignored_visible ? 'Clicker ignored' : 'Clicker blocked'}
            </Badge>
          </Button>
        )}

        <RemotePopover />

        <Button
          size="sm"
          variant="secondary"
          className="studio-screen-toggle"
          aria-pressed={outputs_open.output}
          onClick={() => toggleOutputWindow('output')}
        >
          <span className="studio-output-dot" data-active={String(outputs_open.output)} />
          Output
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="studio-screen-toggle"
          aria-pressed={outputs_open.stage}
          onClick={() => toggleOutputWindow('stage')}
        >
          <span className="studio-output-dot" data-active={String(outputs_open.stage)} />
          Stage
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="studio-screen-toggle"
          aria-pressed={outputs_open.confidence}
          onClick={() => toggleOutputWindow('confidence')}
        >
          <span className="studio-output-dot" data-active={String(outputs_open.confidence)} />
          Confidence
        </Button>

        {error_log.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            data-testid="error-log-trigger"
            onClick={() => onOpenErrorLog?.()}
          >
            <IconAlertTriangle size={14} stroke={2} />
            <Badge tone="danger">{error_log.length}</Badge>
          </Button>
        )}

        <Divider orientation="vertical" className="studio-titlebar-sep" />

        <IconButton
          size="sm"
          className="studio-theme-toggle"
          label={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
          data-testid="theme-toggle"
          icon={
            theme === 'dark' ? <IconSun size={14} stroke={2} /> : <IconMoon size={14} stroke={2} />
          }
          onClick={() => {
            void toggleTheme();
          }}
        />

        {!is_mac && (
          <div className="studio-win-controls">
            <IconButton
              size="sm"
              label="Minimize"
              className="studio-win-btn"
              data-testid="win-min"
              icon={<IconMinus size={14} stroke={2} />}
              onClick={() => {
                void getPresenter()?.minimizeWindow();
              }}
            />
            <IconButton
              size="sm"
              label="Maximize"
              className="studio-win-btn"
              data-testid="win-max"
              icon={<IconSquare size={12} stroke={2} />}
              onClick={() => {
                void getPresenter()?.maximizeWindow();
              }}
            />
            <IconButton
              size="sm"
              label="Close"
              className="studio-win-btn studio-win-btn--close"
              data-testid="win-close"
              icon={<IconX size={14} stroke={2} />}
              onClick={() => {
                void getPresenter()?.closeWindow();
              }}
            />
          </div>
        )}
      </div>
    </header>
  );
}

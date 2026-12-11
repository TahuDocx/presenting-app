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
import { useMemo } from 'react';
import type { PresenterBridge } from '../../../shared/ipc';
import type { AppInfo, StudioMode } from '../../../shared/types';
import { isMacPlatform } from '../../lib/platform';
import { useControlStore } from '../../model/stores/control-store';
import { useOutputStore } from '../../model/stores/output-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { useToastsStore } from '../../model/stores/toasts-store';
import { Badge, Button, Divider, IconButton, Menubar, Tabs } from '../ui';
import type { MenubarMenuSpec, TabItem } from '../ui';

export interface TitleBarProps {
  platformOverride?: string;
  appInfo?: AppInfo | null;
  onOpenErrorLog?: () => void;
}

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
  const openImportSongModal = useControlStore((s) => s.openImportSongModal);
  const openNewSongModal = useControlStore((s) => s.openNewSongModal);
  const triggerForcedIpcError = useControlStore((s) => s.triggerForcedIpcError);
  const theme = useSettingsStore((s) => s.library.theme);
  const error_log = useToastsStore((s) => s.errorLog);

  const is_mac = isMacPlatform(platformOverride ?? appInfo?.platform);
  const mod_key = is_mac ? 'Cmd' : 'Ctrl';

  const menus: MenubarMenuSpec[] = useMemo(
    () => [
      {
        id: 'file',
        label: 'File',
        items: [
          {
            id: 'file-import-song',
            label: 'Import Song…',
            onSelect: () => {
              openImportSongModal();
            }
          },
          {
            id: 'file-new-song',
            label: 'New Song',
            shortcut: `${mod_key}+N`,
            onSelect: () => {
              openNewSongModal();
            }
          },
          {
            id: 'file-new-presentation',
            label: 'New Presentation',
            shortcut: `${mod_key}+Shift+N`,
            disabled: true
          },
          { type: 'separator', id: 'file-sep-1' },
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
          { id: 'edit-undo', label: 'Undo', shortcut: `${mod_key}+Z`, disabled: true },
          { id: 'edit-redo', label: 'Redo', shortcut: `${mod_key}+Shift+Z`, disabled: true }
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
            shortcut: `${mod_key}+J`,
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
            onSelect: () => {
              useOutputStore.getState().setOutput({ showState: 'clear' });
            }
          },
          {
            id: 'pres-black',
            label: 'Black',
            onSelect: () => {
              useOutputStore.getState().setOutput({ showState: 'black' });
            }
          },
          {
            id: 'pres-logo',
            label: 'Logo',
            onSelect: () => {
              useOutputStore.getState().setOutput({ showState: 'logo' });
            }
          },
          { type: 'separator', id: 'pres-sep-1' },
          {
            id: 'pres-clear-all',
            label: 'Clear All',
            danger: true,
            onSelect: () => {
              useOutputStore.getState().resetOutput();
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
            shortcut: 'F2',
            onSelect: () => {
              toggleOutputWindow('output');
            }
          },
          {
            id: 'win-toggle-stage',
            label: 'Toggle Stage',
            shortcut: 'F3',
            onSelect: () => {
              toggleOutputWindow('stage');
            }
          },
          {
            id: 'win-toggle-confidence',
            label: 'Toggle Confidence',
            shortcut: 'F4',
            onSelect: () => {
              toggleOutputWindow('confidence');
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
    ],
    [
      mod_key,
      onOpenErrorLog,
      openImportSongModal,
      openNewSongModal,
      setMode,
      toggleBottomBin,
      toggleOutputWindow,
      toggleTheme,
      triggerForcedIpcError
    ]
  );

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
          <Menubar menus={menus} ariaLabel="Application Menu" />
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
          icon={theme === 'dark' ? <IconSun size={14} stroke={2} /> : <IconMoon size={14} stroke={2} />}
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

/**
 * main/infra/output-window -- Audience Output window lifecycle: create, place on a display, follow display changes.
 * Layer: main/infra  Rank: 4  (imports electron, displays, state, windows, shared/ipc, shared/types)
 * Invariant: The Output is a pure render sink (registered OutputSink); fullscreen only on a non-primary display,
 * otherwise a movable 16:9 window on the primary work area.
 */
import { BrowserWindow, screen } from 'electron';
import type { Display } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { DisplayInfo } from '../../shared/types';
import { computeWindowedOutputBounds, pickOutputDisplay } from './displays';
import { registerOutputSink } from './state';
import type { AppState } from './state';
import { applyWindowHardening } from './windows';
import type { ControlWindowOptions } from './windows';

const OUTPUT_WINDOW_ID = 'output-1';

export interface OutputWindowOptions extends ControlWindowOptions {
  preloadPath: string;
  /** Called whenever the Output window opens or closes (including OS close). */
  onOpenChange: (is_open: boolean) => void;
}

export interface OutputWindowManager {
  isOpen: () => boolean;
  /** Open when closed, close when open; returns the new open state. */
  toggle: () => boolean;
  /** Re-place the open window (after `outputMonitor` changes or displays change). */
  reposition: () => void;
  listDisplays: () => DisplayInfo[];
  dispose: () => void;
}

function toDisplayInfo(display: Display, primary_id: number, index: number): DisplayInfo {
  const size = `${display.bounds.width}×${display.bounds.height}`;
  const name = display.label?.trim() || `Display ${index + 1}`;
  return {
    id: String(display.id),
    label: `${name} (${size})${display.id === primary_id ? ' — Primary' : ''}`,
    bounds: { ...display.bounds },
    workArea: { ...display.workArea },
    isPrimary: display.id === primary_id
  };
}

/**
 * List connected displays as `DisplayInfo` (primary flagged) in Electron's order.
 */
export function listConnectedDisplays(): DisplayInfo[] {
  const primary_id = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((display, index) => toDisplayInfo(display, primary_id, index));
}

/**
 * Create the Audience Output window manager.
 * Side effect: subscribes to `screen` display events until `dispose()`; opening creates a sandboxed BrowserWindow
 * and registers it as an OutputSink in `app_state`.
 */
export function createOutputWindowManager(
  app_state: AppState,
  options: OutputWindowOptions
): OutputWindowManager {
  let output_window: BrowserWindow | null = null;
  let unregisterSink: (() => void) | null = null;

  const place = (win: BrowserWindow): void => {
    const displays = listConnectedDisplays();
    const target = pickOutputDisplay(displays, app_state.settings.machine.outputMonitor);
    if (target) {
      win.setAspectRatio(0);
      win.setBounds(target.bounds);
      win.setFullScreen(true);
      return;
    }
    // Single monitor (or display unplugged): movable 16:9 window on the primary work area.
    const primary = displays.find((item) => item.isPrimary) ?? displays[0];
    if (win.isFullScreen()) {
      win.setFullScreen(false);
    }
    win.setBounds(computeWindowedOutputBounds(primary.workArea));
    win.setAspectRatio(16 / 9);
  };

  const open = (): void => {
    const win = new BrowserWindow({
      show: false,
      frame: false,
      title: 'Audience Output',
      backgroundColor: '#000000',
      autoHideMenuBar: true,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        preload: options.preloadPath
      }
    });
    output_window = win;
    applyWindowHardening(win, options);
    place(win);

    unregisterSink = registerOutputSink(app_state, {
      id: OUTPUT_WINDOW_ID,
      isDestroyed: () => win.isDestroyed(),
      send: (state) => win.webContents.send(IPC_CHANNELS.OUTPUT_STATE, state)
    });

    // Never steal keyboard focus from Control when the Output appears.
    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) {
        win.showInactive();
      }
    });
    win.on('closed', () => {
      unregisterSink?.();
      unregisterSink = null;
      if (output_window === win) {
        output_window = null;
      }
      options.onOpenChange(false);
    });

    if (options.devUrl) {
      const dev_url = new URL(options.devUrl);
      dev_url.searchParams.set('window', 'output');
      dev_url.searchParams.set('id', OUTPUT_WINDOW_ID);
      void win.loadURL(dev_url.toString());
    } else {
      void win.loadFile(options.htmlPath, { query: { window: 'output', id: OUTPUT_WINDOW_ID } });
    }
    options.onOpenChange(true);
  };

  const close = (): void => {
    if (output_window && !output_window.isDestroyed()) {
      output_window.close();
    }
  };

  const reposition = (): void => {
    if (output_window && !output_window.isDestroyed()) {
      place(output_window);
    }
  };

  screen.on('display-added', reposition);
  screen.on('display-removed', reposition);
  screen.on('display-metrics-changed', reposition);

  return {
    isOpen: () => output_window !== null && !output_window.isDestroyed(),
    toggle: () => {
      if (output_window && !output_window.isDestroyed()) {
        close();
        return false;
      }
      open();
      return true;
    },
    reposition,
    listDisplays: listConnectedDisplays,
    dispose: () => {
      screen.removeListener('display-added', reposition);
      screen.removeListener('display-removed', reposition);
      screen.removeListener('display-metrics-changed', reposition);
      close();
    }
  };
}

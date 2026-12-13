/**
 * main/infra/output-window -- Audience Output, Stage Display, and Confidence Display window lifecycle: create, place on displays, follow display changes.
 * Layer: main/infra  Rank: 4  (imports electron, displays, state, windows, shared/ipc, shared/types)
 * Invariant: Secondary windows are pure render sinks (registered OutputSinks); fullscreen only on non-primary displays,
 * otherwise movable 16:9 windows on the primary work area (cascaded so Output, Stage, and Confidence stay separable).
 */
import { BrowserWindow, screen } from 'electron';
import type { Display } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { DisplayInfo, WindowsOpenState } from '../../shared/types';
import { computeWindowedOutputBounds, pickOutputDisplay } from './displays';
import { registerOutputSink } from './state';
import type { AppState } from './state';
import { applyWindowHardening } from './windows';
import type { ControlWindowOptions } from './windows';

export type ManagedDisplayKind = 'output' | 'stage' | 'confidence';

interface ManagedWindowSpec {
  sinkId: string;
  queryWindow: 'output' | 'stage' | 'confidence';
  queryId?: string;
  title: string;
  windowedOffsetPx: number;
}

const WINDOW_SPECS: Record<ManagedDisplayKind, ManagedWindowSpec> = {
  output: {
    sinkId: 'output-1',
    queryWindow: 'output',
    queryId: 'output-1',
    title: 'Audience Output',
    windowedOffsetPx: 0
  },
  stage: {
    sinkId: 'stage',
    queryWindow: 'stage',
    title: 'Stage Display',
    windowedOffsetPx: 36
  },
  confidence: {
    sinkId: 'confidence',
    queryWindow: 'confidence',
    title: 'Confidence Display',
    windowedOffsetPx: 72
  }
};

export interface OutputWindowOptions extends ControlWindowOptions {
  preloadPath: string;
  /** Called whenever a managed secondary window opens or closes (including OS close). */
  onOpenChange: (state: Partial<WindowsOpenState>) => void;
}

export interface OutputWindowManager {
  isOpen: (kind?: ManagedDisplayKind) => boolean;
  /** Open when closed, close when open; returns the new open state. */
  toggle: (kind?: ManagedDisplayKind) => boolean;
  /** Re-place open window(s) after display assignment or OS display topology changes. */
  reposition: (kind?: ManagedDisplayKind) => void;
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
 * Create the secondary display window manager (Audience Output + Stage Display).
 * Side effect: subscribes to `screen` display events until `dispose()`; opening creates sandboxed BrowserWindows
 * and registers each as an OutputSink in `app_state`.
 */
export function createOutputWindowManager(
  app_state: AppState,
  options: OutputWindowOptions
): OutputWindowManager {
  const windows: Record<ManagedDisplayKind, BrowserWindow | null> = {
    output: null,
    stage: null,
    confidence: null
  };
  const unregisters: Record<ManagedDisplayKind, (() => void) | null> = {
    output: null,
    stage: null,
    confidence: null
  };
  const assigned_display_ids: Record<ManagedDisplayKind, string | null> = {
    output: null,
    stage: null,
    confidence: null
  };

  const getPreferredMonitor = (kind: ManagedDisplayKind): string | null => {
    switch (kind) {
      case 'stage':
        return app_state.settings.machine.stageMonitor;
      case 'confidence':
        return app_state.settings.machine.confidenceMonitor;
      case 'output':
        return app_state.settings.machine.outputMonitor;
    }
  };

  const place = (kind: ManagedDisplayKind, win: BrowserWindow): void => {
    const displays = listConnectedDisplays();
    const excluded = new Set<string>();
    if (kind === 'stage' && assigned_display_ids.output) {
      excluded.add(assigned_display_ids.output);
    } else if (kind === 'confidence') {
      if (assigned_display_ids.output) {
        excluded.add(assigned_display_ids.output);
      }
      if (assigned_display_ids.stage) {
        excluded.add(assigned_display_ids.stage);
      }
    }

    const target = pickOutputDisplay(displays, getPreferredMonitor(kind), excluded);
    if (target) {
      assigned_display_ids[kind] = target.id;
      win.setAspectRatio(0);
      win.setBounds(target.bounds);
      win.setFullScreen(true);
      return;
    }

    assigned_display_ids[kind] = null;
    const primary = displays.find((item) => item.isPrimary) ?? displays[0];
    if (win.isFullScreen()) {
      win.setFullScreen(false);
    }
    win.setBounds(computeWindowedOutputBounds(primary.workArea, WINDOW_SPECS[kind].windowedOffsetPx));
    win.setAspectRatio(16 / 9);
  };

  const open = (kind: ManagedDisplayKind): void => {
    const spec = WINDOW_SPECS[kind];
    const win = new BrowserWindow({
      show: false,
      frame: false,
      title: spec.title,
      backgroundColor: '#000000',
      autoHideMenuBar: true,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        preload: options.preloadPath
      }
    });
    windows[kind] = win;
    applyWindowHardening(win, options);
    place(kind, win);

    unregisters[kind] = registerOutputSink(app_state, {
      id: spec.sinkId,
      isDestroyed: () => win.isDestroyed(),
      send: (state) => win.webContents.send(IPC_CHANNELS.OUTPUT_STATE, state)
    });

    // Never steal keyboard focus from Control when Output or Stage appears.
    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) {
        win.showInactive();
      }
    });
    win.on('closed', () => {
      unregisters[kind]?.();
      unregisters[kind] = null;
      assigned_display_ids[kind] = null;
      if (windows[kind] === win) {
        windows[kind] = null;
      }
      options.onOpenChange({ [kind]: false });
    });

    if (options.devUrl) {
      const dev_url = new URL(options.devUrl);
      dev_url.searchParams.set('window', spec.queryWindow);
      if (spec.queryId) {
        dev_url.searchParams.set('id', spec.queryId);
      }
      void win.loadURL(dev_url.toString());
    } else {
      const query: Record<string, string> = { window: spec.queryWindow };
      if (spec.queryId) {
        query.id = spec.queryId;
      }
      void win.loadFile(options.htmlPath, { query });
    }
    options.onOpenChange({ [kind]: true });
  };

  const close = (kind: ManagedDisplayKind): void => {
    const win = windows[kind];
    if (win && !win.isDestroyed()) {
      win.close();
    }
  };

  const reposition = (kind?: ManagedDisplayKind): void => {
    const targets: ManagedDisplayKind[] = kind ? [kind] : ['output', 'stage', 'confidence'];
    for (const target_kind of targets) {
      const win = windows[target_kind];
      if (win && !win.isDestroyed()) {
        place(target_kind, win);
      }
    }
  };

  const handleDisplayChange = (): void => {
    reposition();
  };

  screen.on('display-added', handleDisplayChange);
  screen.on('display-removed', handleDisplayChange);
  screen.on('display-metrics-changed', handleDisplayChange);

  return {
    isOpen: (kind: ManagedDisplayKind = 'output') => {
      const win = windows[kind];
      return win !== null && !win.isDestroyed();
    },
    toggle: (kind: ManagedDisplayKind = 'output') => {
      const win = windows[kind];
      if (win && !win.isDestroyed()) {
        close(kind);
        return false;
      }
      open(kind);
      return true;
    },
    reposition,
    listDisplays: listConnectedDisplays,
    dispose: () => {
      screen.removeListener('display-added', handleDisplayChange);
      screen.removeListener('display-removed', handleDisplayChange);
      screen.removeListener('display-metrics-changed', handleDisplayChange);
      close('output');
      close('stage');
      close('confidence');
    }
  };
}

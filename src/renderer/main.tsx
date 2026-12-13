/**
 * renderer/main -- Renderer entrypoint mounting ControlRoot by default and preserving #ui and #harness dev routes.
 * Layer: renderer  Rank: 7  (mounts root window shell)
 * Invariant: Never accesses Node/Electron APIs directly; communicates strictly through window.presenter.
 */
import './tokens.css';
import './fonts.css';
import './app.css';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { PresenterBridge } from '../shared/ipc';
import type { AppInfo } from '../shared/types';
import { ConfidenceRoot } from './views/confidence/ConfidenceRoot';
import { ControlRoot } from './views/control/ControlRoot';
import { DevHarnessRoot } from './views/control/DevHarnessRoot';
import { UiGalleryRoot } from './views/gallery/UiGalleryRoot';
import { OutputRoot } from './views/output/OutputRoot';
import { StageRoot } from './views/stage/StageRoot';

declare global {
  interface Window {
    presenter: PresenterBridge;
    __m0SessionToken: string;
  }
}

if (!window.__m0SessionToken) {
  window.__m0SessionToken = crypto.randomUUID();
}

const MODIFIER_ONLY_KEYS = new Set(['Control', 'Meta', 'Alt', 'Shift']);

function formatShortcutEvent(event: KeyboardEvent): string | null {
  if (MODIFIER_ONLY_KEYS.has(event.key)) {
    return null;
  }
  const parts: string[] = [];
  if (event.ctrlKey) {
    parts.push('Ctrl');
  }
  if (event.metaKey) {
    parts.push('Cmd');
  }
  if (event.altKey) {
    parts.push('Alt');
  }
  if (event.shiftKey) {
    parts.push('Shift');
  }
  const normalized_key = event.key.length === 1 ? event.key.toUpperCase() : event.key;
  parts.push(normalized_key);
  return parts.join('+');
}

/**
 * Mount the root window shell with M0 contextmenu suppression, shortcut diagnostics, and app info lookup.
 * Side effect: binds document contextmenu suppression and global keydown capture, and invokes IPC via window.presenter.
 */
function RendererBootstrap() {
  const [last_shortcut, setLastShortcut] = useState<string>('None');
  const [app_info, setAppInfo] = useState<AppInfo | null>(null);
  const [route_hash, setRouteHash] = useState<string>(() => window.location.hash);

  useEffect(() => {
    const handleContextMenu = (event: MouseEvent): void => {
      event.preventDefault();
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      const formatted = formatShortcutEvent(event);
      if (formatted) {
        setLastShortcut(formatted);
      }
    };

    const handleHashChange = (): void => {
      setRouteHash(window.location.hash);
    };

    document.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('hashchange', handleHashChange);

    if (window.presenter) {
      void window.presenter.getAppInfo().then((result) => {
        if (result.ok) {
          setAppInfo(result.data);
        }
      });
    }

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  // Secondary render-sink windows are routed by query (`?window=output&id=output-1`, `?window=stage`, `?window=confidence`).
  const window_kind = new URLSearchParams(window.location.search).get('window');
  if (window_kind === 'output') {
    return <OutputRoot />;
  }
  if (window_kind === 'stage') {
    return <StageRoot />;
  }
  if (window_kind === 'confidence') {
    return <ConfidenceRoot />;
  }

  if (route_hash === '#ui') {
    return <UiGalleryRoot />;
  }

  if (route_hash === '#harness') {
    return <DevHarnessRoot lastShortcut={last_shortcut} appInfo={app_info} />;
  }

  return <ControlRoot lastShortcut={last_shortcut} appInfo={app_info} />;
}

const root_element = document.getElementById('root');
if (root_element) {
  createRoot(root_element).render(
    <StrictMode>
      <RendererBootstrap />
    </StrictMode>
  );
}

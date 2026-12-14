/**
 * remote/main -- Entry point for the standalone LAN wireless phone remote SPA.
 * Layer: remote  Rank: 1  (imports tokens.css, remote.css, App, react-dom only; zero desktop/main imports)
 * Invariant: Runs in any mobile browser over LAN without Electron or preload APIs.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../renderer/tokens.css';
import './remote.css';
import { RemoteApp } from './App';

const root_el = document.getElementById('remote-root');
if (root_el) {
  createRoot(root_el).render(
    <StrictMode>
      <RemoteApp />
    </StrictMode>
  );
}

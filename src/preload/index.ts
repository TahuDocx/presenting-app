/**
 * preload/index -- Strict contextBridge exposure of typed PresenterBridge onto window.presenter.
 * Layer: preload  Rank: 0  (imports electron and shared/* only)
 * Invariant: Raw ipcRenderer is never exposed to renderer contexts.
 */
import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc';
import type { PresenterBridge } from '../shared/ipc';
import type { OutputState } from '../shared/types';

const bridge: PresenterBridge = {
  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_INFO),
  logError: (message: string, detail?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.APP_LOG_ERROR, message, detail),
  minimizeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MINIMIZE),
  maximizeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MAXIMIZE),
  closeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CLOSE),
  broadcastOutput: (state: OutputState) => ipcRenderer.invoke(IPC_CHANNELS.OUTPUT_BROADCAST, state),
  getOutputState: () => ipcRenderer.invoke(IPC_CHANNELS.OUTPUT_GET),
  onOutputState: (listener: (state: OutputState) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, state: OutputState): void => {
      listener(state);
    };
    ipcRenderer.on(IPC_CHANNELS.OUTPUT_STATE, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.OUTPUT_STATE, wrapped);
    };
  }
};

contextBridge.exposeInMainWorld('presenter', bridge);

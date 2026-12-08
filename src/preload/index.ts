/**
 * preload/index -- Strict contextBridge exposure of typed PresenterBridge onto window.presenter.
 * Layer: preload  Rank: 0  (imports electron and shared/* only)
 * Invariant: Raw ipcRenderer is never exposed to renderer contexts.
 */
import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc';
import type { PresenterBridge } from '../shared/ipc';
import type {
  LibrarySettings,
  MachineSettings,
  OutputState,
  SectionTypeDef
} from '../shared/types';

const bridge: PresenterBridge = {
  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_INFO),
  logError: (message: string, detail?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.APP_LOG_ERROR, message, detail),
  forceTestError: () => ipcRenderer.invoke(IPC_CHANNELS.APP_FORCE_ERROR_TEST),
  minimizeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MINIMIZE),
  maximizeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MAXIMIZE),
  closeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CLOSE),
  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
  saveMachineSettings: (patch: Partial<MachineSettings>) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE_MACHINE, patch),
  saveLibrarySettings: (patch: Partial<LibrarySettings>) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE_LIBRARY, patch),
  getSectionTypes: () => ipcRenderer.invoke(IPC_CHANNELS.SECTION_TYPES_GET),
  saveSectionTypes: (types: SectionTypeDef[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.SECTION_TYPES_SAVE, types),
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

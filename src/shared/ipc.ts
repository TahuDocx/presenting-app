/**
 * shared/ipc -- Typed IPC channel constants and preload window.presenter bridge contract.
 * Layer: shared  Rank: 1  (imports shared/types only)
 * Invariant: Preload exposes only these strictly typed methods; raw ipcRenderer is never exposed.
 */
import type { AppInfo, IpcResult, OutputState } from './types';

export const IPC_CHANNELS = {
  APP_INFO: 'app:info',
  APP_LOG_ERROR: 'app:logError',
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_MAXIMIZE: 'window:maximize',
  WINDOW_CLOSE: 'window:close',
  OUTPUT_BROADCAST: 'output:broadcast',
  OUTPUT_GET: 'output:get',
  OUTPUT_STATE: 'output:state'
} as const;

export interface PresenterBridge {
  getAppInfo(): Promise<IpcResult<AppInfo>>;
  logError(message: string, detail?: string): Promise<IpcResult<void>>;
  minimizeWindow(): Promise<IpcResult<void>>;
  maximizeWindow(): Promise<IpcResult<void>>;
  closeWindow(): Promise<IpcResult<void>>;
  broadcastOutput(state: OutputState): Promise<IpcResult<OutputState>>;
  getOutputState(): Promise<IpcResult<OutputState>>;
  onOutputState(listener: (state: OutputState) => void): () => void;
}

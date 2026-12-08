/**
 * shared/ipc -- Typed IPC channel constants and preload window.presenter bridge contract.
 * Layer: shared  Rank: 1  (imports shared/types only)
 * Invariant: Preload exposes only these strictly typed methods; raw ipcRenderer is never exposed.
 */
import type {
  AppInfo,
  IpcResult,
  LibrarySettings,
  MachineSettings,
  OutputState,
  SectionTypeDef,
  Settings
} from './types';

export const IPC_CHANNELS = {
  APP_INFO: 'app:info',
  APP_LOG_ERROR: 'app:logError',
  APP_FORCE_ERROR_TEST: 'app:forceErrorTest',
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_MAXIMIZE: 'window:maximize',
  WINDOW_CLOSE: 'window:close',
  SETTINGS_GET: 'settings:get',
  SETTINGS_SAVE_MACHINE: 'settings:saveMachine',
  SETTINGS_SAVE_LIBRARY: 'settings:saveLibrary',
  SECTION_TYPES_GET: 'sectionTypes:get',
  SECTION_TYPES_SAVE: 'sectionTypes:save',
  OUTPUT_BROADCAST: 'output:broadcast',
  OUTPUT_GET: 'output:get',
  OUTPUT_STATE: 'output:state'
} as const;

export interface PresenterBridge {
  getAppInfo(): Promise<IpcResult<AppInfo>>;
  logError(message: string, detail?: string): Promise<IpcResult<void>>;
  forceTestError(): Promise<IpcResult<void>>;
  minimizeWindow(): Promise<IpcResult<void>>;
  maximizeWindow(): Promise<IpcResult<void>>;
  closeWindow(): Promise<IpcResult<void>>;
  getSettings(): Promise<IpcResult<Settings>>;
  saveMachineSettings(patch: Partial<MachineSettings>): Promise<IpcResult<MachineSettings>>;
  saveLibrarySettings(patch: Partial<LibrarySettings>): Promise<IpcResult<LibrarySettings>>;
  getSectionTypes(): Promise<IpcResult<SectionTypeDef[]>>;
  saveSectionTypes(types: SectionTypeDef[]): Promise<IpcResult<SectionTypeDef[]>>;
  broadcastOutput(state: OutputState): Promise<IpcResult<OutputState>>;
  getOutputState(): Promise<IpcResult<OutputState>>;
  onOutputState(listener: (state: OutputState) => void): () => void;
}

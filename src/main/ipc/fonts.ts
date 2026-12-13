/**
 * main/ipc/fonts -- Electron IPC handler exposing bundled + offline OS font families.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/error, infra/fonts)
 * Invariant: Offline-only enumeration; delegates OS font discovery to infra/fonts.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { AppError, FontCatalog } from '../../shared/types';
import { handleIpc } from '../infra/error';
import { listFontCatalog } from '../infra/fonts';

/**
 * Register the `fonts:list` IPC handler returning bundled and installed system font families.
 */
export function registerFontsIpc(on_error?: (err: AppError) => void): void {
  ipcMain.handle(IPC_CHANNELS.FONTS_LIST, () =>
    handleIpc<FontCatalog>(() => listFontCatalog(), on_error)
  );
}

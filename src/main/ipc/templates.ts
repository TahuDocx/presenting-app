/**
 * main/ipc/templates -- Electron IPC handlers for template CRUD (`templates:*`).
 * Layer: main/ipc  Rank: 6  (imports electron, shared/*, infra/error, infra/state, services/templates)
 * Invariant: Handlers never touch fs directly; every operation delegates to services/templates with IpcResult wrapping.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { AppError, Template, TemplateListResult } from '../../shared/types';
import { handleIpc } from '../infra/error';
import { assertLibraryWritable } from '../infra/state';
import type { AppState } from '../infra/state';
import {
  deleteTemplate,
  duplicateTemplate,
  listTemplates,
  readTemplate,
  saveTemplate
} from '../services/templates';

/**
 * Register `templates:*` IPC handlers bound to `app_state.paths.templatesDir`.
 * Side effect: binds Electron `ipcMain.handle` listeners for template persistence.
 */
export function registerTemplatesIpc(
  app_state: AppState,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.TEMPLATES_LIST, () =>
    handleIpc<TemplateListResult>(() => listTemplates(app_state.paths.templatesDir), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.TEMPLATES_READ, (_event, template_id: string) =>
    handleIpc<Template>(() => readTemplate(app_state.paths.templatesDir, template_id), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.TEMPLATES_SAVE, (_event, template: Template) =>
    handleIpc<Template>(() => {
      assertLibraryWritable(app_state);
      return saveTemplate(app_state.paths.templatesDir, template);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.TEMPLATES_DUPLICATE, (_event, template_id: string) =>
    handleIpc<Template>(() => {
      assertLibraryWritable(app_state);
      return duplicateTemplate(app_state.paths.templatesDir, template_id);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.TEMPLATES_DELETE, (_event, template_id: string) =>
    handleIpc<void>(() => {
      assertLibraryWritable(app_state);
      return deleteTemplate(app_state.paths.templatesDir, template_id);
    }, on_error)
  );
}

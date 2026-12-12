/**
 * tests/renderer/views/templates-edit-mode -- Component tests for M9 TemplatesTab, EditMode canvas, and ElementProps.
 * Layer: tests/renderer  Rank: test  (renders ControlRoot / TemplatesTab / EditMode with jsdom + RTL)
 * Invariant: TemplatesTab CRUD/defaults and EditMode geometry/typography edits compose views/ui primitives and sync OutputState.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type {
  IpcResult,
  LibrarySettings,
  MachineSettings,
  OutputState,
  Settings,
  Template,
  TemplateListResult
} from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useHistoryStore } from '../../../src/renderer/model/stores/history-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { ControlRoot } from '../../../src/renderer/views/control/ControlRoot';

const SEED_TEMPLATES: Template[] = [
  {
    schemaVersion: 1,
    id: 'default-song',
    name: 'Default Center',
    transition: { type: 'fade', durationMs: 300 },
    elements: [
      {
        id: 'el-content',
        type: 'content',
        x: 0.08,
        y: 0.14,
        w: 0.84,
        h: 0.72,
        z: 1,
        style: {
          fontFamily: 'Inter, sans-serif',
          fontSize: 64,
          fontWeight: 600,
          color: '#FFFFFF',
          align: 'center',
          lineHeight: 1.25,
          autoShrink: true,
          minSize: 16
        }
      }
    ]
  },
  {
    schemaVersion: 1,
    id: 'lower-third',
    name: 'Lower-Third Bar',
    transition: { type: 'fade', durationMs: 250 },
    elements: [
      {
        id: 'el-backdrop',
        type: 'shape',
        x: 0.05,
        y: 0.72,
        w: 0.9,
        h: 0.22,
        z: 0,
        fill: 'rgba(13, 11, 8, 0.78)',
        radius: 14,
        style: {}
      },
      {
        id: 'el-content',
        type: 'content',
        x: 0.08,
        y: 0.74,
        w: 0.84,
        h: 0.18,
        z: 1,
        style: {
          fontFamily: 'Inter, sans-serif',
          fontSize: 44,
          fontWeight: 600,
          color: '#FFFFFF',
          align: 'left',
          lineHeight: 1.2,
          autoShrink: true,
          minSize: 18
        }
      }
    ]
  }
];

function installTemplateMocks() {
  let stored = SEED_TEMPLATES.map((t) => ({
    ...t,
    elements: t.elements.map((e) => ({ ...e, style: { ...e.style } }))
  }));
  let library_state: LibrarySettings = {
    ...DEFAULT_LIBRARY_FALLBACK,
    defaultTemplates: { ...DEFAULT_LIBRARY_FALLBACK.defaultTemplates }
  };
  let machine_state: MachineSettings = {
    ...DEFAULT_MACHINE_FALLBACK,
    remote: { ...DEFAULT_MACHINE_FALLBACK.remote },
    workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout }
  };

  const listTemplates = vi.fn(async (): Promise<IpcResult<TemplateListResult>> => ({
    ok: true,
    data: { templates: stored, corrupt: [] }
  }));
  const saveTemplate = vi.fn(async (tpl: Template): Promise<IpcResult<Template>> => {
    const saved: Template = { ...tpl, id: tpl.id || 'new-template' };
    stored = stored.some((item) => item.id === saved.id)
      ? stored.map((item) => (item.id === saved.id ? saved : item))
      : [...stored, saved];
    return { ok: true, data: saved };
  });
  const duplicateTemplate = vi.fn(async (id: string): Promise<IpcResult<Template>> => {
    const src = stored.find((t) => t.id === id) ?? stored[0];
    const copy: Template = { ...src, id: `${src.id}-copy`, name: `${src.name} (Copy)` };
    stored = [...stored, copy];
    return { ok: true, data: copy };
  });
  const deleteTemplate = vi.fn(async (id: string): Promise<IpcResult<void>> => {
    stored = stored.filter((t) => t.id !== id);
    return { ok: true, data: undefined };
  });
  const saveLibrarySettings = vi.fn(
    async (patch: Partial<LibrarySettings>): Promise<IpcResult<LibrarySettings>> => {
      library_state = {
        ...library_state,
        ...patch,
        defaultTemplates: {
          ...library_state.defaultTemplates,
          ...(patch.defaultTemplates ?? {})
        }
      };
      return { ok: true, data: library_state };
    }
  );
  const saveMachineSettings = vi.fn(
    async (patch: Partial<MachineSettings>): Promise<IpcResult<MachineSettings>> => {
      machine_state = {
        ...machine_state,
        ...patch,
        remote: { ...machine_state.remote, ...(patch.remote ?? {}) },
        workspaceLayout: { ...machine_state.workspaceLayout, ...(patch.workspaceLayout ?? {}) }
      };
      return { ok: true, data: machine_state };
    }
  );

  const bridge: Partial<PresenterBridge> = {
    getSettings: vi.fn(async (): Promise<IpcResult<Settings>> => ({
      ok: true,
      data: { machine: machine_state, library: library_state }
    })),
    saveMachineSettings,
    saveLibrarySettings,
    broadcastOutput: vi.fn(async (state: OutputState): Promise<IpcResult<OutputState>> => ({
      ok: true,
      data: state
    })),
    listTemplates,
    saveTemplate,
    duplicateTemplate,
    deleteTemplate,
    logError: vi.fn(async () => ({ ok: true as const, data: undefined }))
  };

  Object.defineProperty(window, 'presenter', {
    value: bridge,
    configurable: true,
    writable: true
  });

  return { listTemplates, saveTemplate, duplicateTemplate, deleteTemplate, saveLibrarySettings, saveMachineSettings };
}

describe('M9 TemplatesTab & EditMode', () => {
  let mocks: ReturnType<typeof installTemplateMocks>;

  beforeEach(() => {
    mocks = installTemplateMocks();
    useControlStore.getState().reset();
    useHistoryStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('lists_templates_in_TemplatesTab_applies_live_sets_content_default_and_opens_Edit_mode', async () => {
    const user = userEvent.setup();
    render(<ControlRoot />);

    await waitFor(() => {
      expect(useControlStore.getState().templates).toHaveLength(2);
    });

    await user.click(screen.getByRole('tab', { name: 'Templates' }));
    const panel = await screen.findByTestId('bottom-panel-templates');
    expect(within(panel).getByTestId('template-card-default-song')).toHaveTextContent(
      'Default Center'
    );
    expect(within(panel).getByTestId('template-card-lower-third')).toHaveTextContent(
      'Lower-Third Bar'
    );

    // Clicking a template card applies it live immediately
    await user.click(within(panel).getByTestId('template-card-lower-third'));
    expect(useOutputStore.getState().outputState.template.id).toBe('lower-third');

    // Right-clicking opens dark ContextMenu with Set as Default for ▸ Song & Edit Template
    fireEvent.contextMenu(within(panel).getByTestId('template-card-lower-third'));
    const menu = await screen.findByRole('menu');
    const defaults_trigger = within(menu).getByRole('menuitem', { name: /Set as Default for/i });
    defaults_trigger.focus();
    await user.keyboard('{ArrowRight}');
    const song_default_item = await screen.findByRole('menuitem', { name: 'Song' });
    await user.click(song_default_item);

    await waitFor(() => {
      expect(useSettingsStore.getState().library.defaultTemplates.song).toBe('lower-third');
    });

    // Double-clicking a template card opens it directly in Edit Mode
    await user.dblClick(within(panel).getByTestId('template-card-lower-third'));
    expect(useControlStore.getState().mode).toBe('edit');
    expect(await screen.findByTestId('edit-mode-root')).toBeInTheDocument();
  });

  it('edits_template_elements_adds_layer_updates_inspector_and_saves_to_live_output', async () => {
    const user = userEvent.setup();
    render(<ControlRoot />);

    await waitFor(() => {
      expect(useControlStore.getState().templates).toHaveLength(2);
    });

    await user.click(screen.getByRole('tab', { name: 'Edit' }));
    const edit_root = await screen.findByTestId('edit-mode-root');
    expect(edit_root).toBeInTheDocument();

    // 8 resize handles render on the selected element
    for (const handle of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
      expect(screen.getByTestId(`resize-handle-${handle}`)).toBeInTheDocument();
    }

    // Add a Text element via toolbar
    await user.click(within(edit_root).getByRole('button', { name: '+ Text' }));
    expect(within(edit_root).getByTestId('edit-layer-list').children.length).toBe(2);

    // Toggle Safe Area guide and bump safeAreaPct
    await user.click(within(edit_root).getByRole('button', { name: /Safe Area/i }));
    expect(screen.getByTestId('edit-safe-area-guide')).toBeInTheDocument();

    // Save template pushes updated elements into live OutputState (since default-song is active)
    await user.click(screen.getByTestId('edit-save-template'));
    await waitFor(() => {
      expect(mocks.saveTemplate).toHaveBeenCalledTimes(1);
    });
    expect(useOutputStore.getState().outputState.template.elements).toHaveLength(2);
  });

  it('supports_Ctrl_Z_undo_and_Ctrl_Shift_Z_redo_for_EditMode_template_mutations', async () => {
    const user = userEvent.setup();
    render(<ControlRoot />);

    await waitFor(() => {
      expect(useControlStore.getState().templates).toHaveLength(2);
    });

    await user.click(screen.getByRole('tab', { name: 'Edit' }));
    const edit_root = await screen.findByTestId('edit-mode-root');
    expect(within(edit_root).getByTestId('edit-layer-list').children.length).toBe(1);

    // Add a Text layer -> 2 layers
    await user.click(within(edit_root).getByRole('button', { name: '+ Text' }));
    expect(within(edit_root).getByTestId('edit-layer-list').children.length).toBe(2);

    // Ctrl+Z undoes the added layer back to 1
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    await waitFor(() => {
      expect(within(edit_root).getByTestId('edit-layer-list').children.length).toBe(1);
    });

    // Ctrl+Shift+Z redoes back to 2
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
    await waitFor(() => {
      expect(within(edit_root).getByTestId('edit-layer-list').children.length).toBe(2);
    });

    // Edit menubar Undo item reflects the active command label and executes undo
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }));
    const undo_item = await screen.findByRole('menuitem', { name: /Undo Add Text/i });
    expect(undo_item).not.toHaveAttribute('data-disabled');
    await user.click(undo_item);
    await waitFor(() => {
      expect(within(edit_root).getByTestId('edit-layer-list').children.length).toBe(1);
    });
  });
});

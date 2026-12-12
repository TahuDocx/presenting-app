/**
 * renderer/views/control/TemplatesTab -- Bottom Bin Templates CRUD grid and per-content-type defaults.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, render/OutputView, model/stores/*)
 * Invariant: Previews render via <OutputView isThumbnail /> (Preview == Output); destructive deletes respect confirmOnDelete.
 */
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import { useMemo, useState } from 'react';
import { createInitialOutputState } from '../../../shared/types';
import type { OutputState, Template, TemplateContentType } from '../../../shared/types';
import { useControlStore } from '../../model/stores/control-store';
import { useOutputStore } from '../../model/stores/output-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { OutputView } from '../../render/OutputView';
import { Badge, Button, ContextMenu, Modal } from '../ui';
import type { ContextMenuEntry } from '../ui';
import './edit-mode.css';

const CONTENT_TYPE_LABELS: Array<{ key: TemplateContentType; label: string }> = [
  { key: 'song', label: 'Song' },
  { key: 'scripture', label: 'Scripture' },
  { key: 'presentation', label: 'Presentation' },
  { key: 'mediaText', label: 'Media Text' }
];

const SAMPLE_PREVIEW_LINES = ['Amazing grace how sweet the sound', 'That saved a wretch like me'];

function buildTemplatePreviewState(template: Template, safe_area_pct: number): OutputState {
  return {
    ...createInitialOutputState('slide', null, null, null, safe_area_pct),
    template,
    content: {
      id: `preview-${template.id}`,
      lines: SAMPLE_PREVIEW_LINES,
      copyright: 'Public Domain'
    }
  };
}

/**
 * Render the Bottom Bin Templates panel with per-content-type default summary, 16:9 template cards,
 * dark portaled context menus, and delete confirmation guard.
 */
export function TemplatesTab() {
  const templates = useControlStore((s) => s.templates);
  const createTemplate = useControlStore((s) => s.createTemplate);
  const applyTemplateToLive = useControlStore((s) => s.applyTemplateToLive);
  const openTemplateInEditMode = useControlStore((s) => s.openTemplateInEditMode);
  const duplicateTemplate = useControlStore((s) => s.duplicateTemplate);
  const deleteTemplate = useControlStore((s) => s.deleteTemplate);
  const setDefaultTemplate = useControlStore((s) => s.setDefaultTemplate);
  const live_template_id = useOutputStore((s) => s.outputState.template.id);
  const default_templates = useSettingsStore((s) => s.library.defaultTemplates);
  const confirm_on_delete = useSettingsStore((s) => s.library.confirmOnDelete);
  const safe_area_pct = useSettingsStore((s) => s.machine.safeAreaPct);

  const [pending_delete, setPendingDelete] = useState<Template | null>(null);

  const template_name_by_id = useMemo(() => {
    const map = new Map<string, string>();
    for (const tpl of templates) {
      map.set(tpl.id, tpl.name);
    }
    return map;
  }, [templates]);

  const requestDelete = (tpl: Template): void => {
    if (confirm_on_delete) {
      setPendingDelete(tpl);
      return;
    }
    void deleteTemplate(tpl.id);
  };

  const buildMenuItems = (tpl: Template): ContextMenuEntry[] => [
    {
      id: `tpl-apply-${tpl.id}`,
      label: 'Apply to Live',
      onSelect: () => applyTemplateToLive(tpl.id)
    },
    {
      id: `tpl-edit-${tpl.id}`,
      label: 'Edit Template',
      onSelect: () => openTemplateInEditMode(tpl.id)
    },
    {
      id: `tpl-dup-${tpl.id}`,
      label: 'Duplicate',
      onSelect: () => {
        void duplicateTemplate(tpl.id);
      }
    },
    {
      id: `tpl-defaults-${tpl.id}`,
      type: 'submenu',
      label: 'Set as Default for',
      items: CONTENT_TYPE_LABELS.map((entry) => ({
        id: `tpl-default-${tpl.id}-${entry.key}`,
        label: entry.label,
        onSelect: () => {
          void setDefaultTemplate(entry.key, tpl.id);
        }
      }))
    },
    { type: 'separator', id: `tpl-sep-${tpl.id}` },
    {
      id: `tpl-delete-${tpl.id}`,
      label: 'Delete…',
      danger: true,
      disabled: templates.length <= 1,
      onSelect: () => requestDelete(tpl)
    }
  ];

  return (
    <div className="studio-templates-tab" data-testid="bottom-panel-templates">
      <aside className="studio-templates-sidebar" aria-label="Default Templates">
        <div className="studio-templates-sidebar-title">Defaults by Content</div>
        {CONTENT_TYPE_LABELS.map((entry) => {
          const assigned_id = default_templates[entry.key];
          const assigned_name = template_name_by_id.get(assigned_id) ?? assigned_id;
          return (
            <div
              key={entry.key}
              className="studio-templates-default-row"
              data-testid={`default-template-${entry.key}`}
            >
              <span className="studio-templates-default-label">{entry.label}</span>
              <span className="studio-templates-default-name">{assigned_name}</span>
            </div>
          );
        })}
      </aside>

      <div className="studio-templates-main">
        <div className="studio-templates-header">
          <span className="studio-templates-count">
            {templates.length} {templates.length === 1 ? 'template' : 'templates'} · Click to apply,
            double-click to edit
          </span>
          <Button
            size="sm"
            variant="secondary"
            data-testid="templates-new-btn"
            onClick={() => {
              void createTemplate();
            }}
          >
            <IconPlus size={14} stroke={2} />
            New Template
          </Button>
        </div>

        <div className="studio-templates-grid">
          {templates.map((tpl) => {
            const is_live = live_template_id === tpl.id;
            const assigned_for = CONTENT_TYPE_LABELS.filter(
              (entry) => default_templates[entry.key] === tpl.id
            );
            const preview_state = buildTemplatePreviewState(tpl, safe_area_pct);

            return (
              <ContextMenu key={tpl.id} items={buildMenuItems(tpl)}>
                <div
                  className="studio-template-card"
                  data-testid={`template-card-${tpl.id}`}
                  data-live={String(is_live)}
                  role="button"
                  tabIndex={0}
                  onClick={() => applyTemplateToLive(tpl.id)}
                  onDoubleClick={() => openTemplateInEditMode(tpl.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      applyTemplateToLive(tpl.id);
                    }
                  }}
                >
                  <div className="studio-template-thumb">
                    <OutputView state={preview_state} isThumbnail muteMedia />
                  </div>
                  <div className="studio-template-card-meta">
                    <span className="studio-template-card-name">{tpl.name}</span>
                    {is_live && <Badge tone="accent">LIVE</Badge>}
                  </div>
                  {assigned_for.length > 0 && (
                    <div className="studio-template-badges">
                      {assigned_for.map((entry) => (
                        <Badge key={entry.key} tone="neutral">
                          {entry.label}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </ContextMenu>
            );
          })}
        </div>
      </div>

      <Modal
        open={pending_delete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDelete(null);
          }
        }}
        title="Delete Template"
        description={
          pending_delete
            ? `Delete "${pending_delete.name}" from templates/? This cannot be undone.`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (pending_delete) {
                  void deleteTemplate(pending_delete.id);
                }
                setPendingDelete(null);
              }}
            >
              Delete Template
            </Button>
          </>
        }
      >
        <div className="studio-meta-label">
          Any content type using this template will fall back to Default Center until reassigned.
        </div>
      </Modal>
    </div>
  );
}

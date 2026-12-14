/**
 * renderer/views/control/QuickSlideBar -- Fast ad-hoc Quick Text Slide modal (Ctrl/Cmd+Shift+T) with live fire & Save as Presentation.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/* and control/settings stores)
 * Invariant: Presents immediately over the selected template with one click or Ctrl/Cmd+Enter; optionally persists to presentations/.
 */
import { useEffect, useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useControlStore } from '../../model/stores/control-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { Button, Modal, Select, TextInput, Textarea } from '../ui';
import type { SelectOption } from '../ui';

/**
 * Render the Quick Text Slide modal (`Ctrl/Cmd+Shift+T` or `+ Quick Slide`).
 */
export function QuickSlideBar() {
  const open = useControlStore((s) => s.quickSlideOpen);
  const templates = useControlStore((s) => s.templates);
  const read_only = useControlStore((s) => s.libraryLock.readOnly);
  const closeQuickSlideModal = useControlStore((s) => s.closeQuickSlideModal);
  const presentQuickSlide = useControlStore((s) => s.presentQuickSlide);
  const saveQuickSlideAsPresentation = useControlStore((s) => s.saveQuickSlideAsPresentation);
  const default_pres_template = useSettingsStore((s) => s.library.defaultTemplates.presentation);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [template_id, setTemplateId] = useState<string>(default_pres_template);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle('');
      setBody('');
      setTemplateId(default_pres_template);
      setSaving(false);
    }
  }, [open, default_pres_template]);

  const template_options = useMemo<SelectOption[]>(
    () => templates.map((tpl) => ({ value: tpl.id, label: tpl.name })),
    [templates]
  );

  const has_content = Boolean(title.trim() || body.trim());

  const handlePresent = (): void => {
    if (!has_content) {
      return;
    }
    presentQuickSlide(title, body, template_id);
  };

  const handleSaveAsPresentation = async (): Promise<void> => {
    if (!has_content || saving || read_only) {
      return;
    }
    setSaving(true);
    try {
      await saveQuickSlideAsPresentation(title, body, template_id);
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && has_content) {
      event.preventDefault();
      handlePresent();
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next_open) => {
        if (!next_open) {
          closeQuickSlideModal();
        }
      }}
      title="Quick Text Slide"
      description="Fire an ad-hoc slide live immediately (Ctrl/Cmd+Enter) or save it as a Presentation."
      footer={
        <>
          <Button size="sm" variant="secondary" onClick={closeQuickSlideModal}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant="secondary"
            data-testid="quick-slide-save-presentation"
            disabled={!has_content || saving || read_only}
            onClick={() => void handleSaveAsPresentation()}
          >
            Save as Presentation
          </Button>
          <Button
            size="sm"
            variant="primary"
            data-testid="quick-slide-present"
            disabled={!has_content}
            onClick={handlePresent}
          >
            Present Live
          </Button>
        </>
      }
    >
      <div className="studio-quick-slide-form" onKeyDown={handleKeyDown}>
        <TextInput
          label="Heading (optional)"
          data-testid="quick-slide-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Nursery Notice"
        />
        <Textarea
          label="Slide Body"
          data-testid="quick-slide-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Type announcement or verse text…"
          rows={4}
          autoFocus
        />
        <div className="studio-quick-slide-template-row">
          <span className="studio-meta-label">Template</span>
          <Select
            ariaLabel="Quick Slide Template"
            value={template_id}
            options={template_options}
            onValueChange={setTemplateId}
          />
        </div>
      </div>
    </Modal>
  );
}

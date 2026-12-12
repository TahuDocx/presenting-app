/**
 * renderer/views/control/ElementProps -- Right-column element & template inspector for EditMode.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/* and shared/types; NEVER touches fs/IPC directly)
 * Invariant: Edits mutate the parent's draft state; changes publish to disk and live Output only on explicit Save.
 */
import { BUNDLED_FONT_FAMILIES } from '../../../shared/types';
import type { LayoutElement, Template, TextStyle } from '../../../shared/types';
import type { AlignAction } from '../../render/geometry';
import { Badge, Button, NumberInput, Select, TextInput, Toggle } from '../ui';
import type { SelectOption } from '../ui';

export interface ElementPropsPanelProps {
  element: LayoutElement | null;
  template: Template;
  isLiveTemplate: boolean;
  isDirty: boolean;
  autoShrinkMinPt: number;
  onChangeElement: (patch: Partial<LayoutElement>) => void;
  onChangeStyle: (patch: Partial<TextStyle>) => void;
  onAlignElement: (action: AlignAction) => void;
  onChangeTemplate: (patch: Partial<Template>) => void;
  onSave: () => void;
  onApplyLive: () => void;
}

const FONT_OPTIONS: SelectOption[] = BUNDLED_FONT_FAMILIES.map((family) => ({
  value: family,
  label: family
}));

const WEIGHT_OPTIONS: SelectOption[] = [
  { value: '400', label: 'Regular (400)' },
  { value: '500', label: 'Medium (500)' },
  { value: '600', label: 'SemiBold (600)' },
  { value: '700', label: 'Bold (700)' }
];

const TRANSITION_OPTIONS: SelectOption[] = [
  { value: 'fade', label: 'Fade' },
  { value: 'none', label: 'Cut (None)' }
];

const ALIGN_BUTTONS: Array<{ action: AlignAction; label: string }> = [
  { action: 'left', label: 'Left' },
  { action: 'centerH', label: 'Ctr H' },
  { action: 'right', label: 'Right' },
  { action: 'top', label: 'Top' },
  { action: 'centerV', label: 'Ctr V' },
  { action: 'bottom', label: 'Bot' }
];

function extractPrimaryFontFamily(font_family?: string): string {
  if (!font_family) {
    return 'Inter';
  }
  const first = font_family.split(',')[0].replace(/['"]/g, '').trim();
  return BUNDLED_FONT_FAMILIES.includes(first as (typeof BUNDLED_FONT_FAMILIES)[number])
    ? first
    : 'Inter';
}

function formatElementKindLabel(type: LayoutElement['type']): string {
  switch (type) {
    case 'content':
      return 'Lyric Content';
    case 'text':
      return 'Text Box';
    case 'shape':
      return 'Shape';
    case 'copyright':
      return 'Copyright';
    case 'timer':
      return 'Timer';
    case 'image':
      return 'Image';
    case 'media':
      return 'Media';
  }
}

/**
 * Render the Element Inspector panel matching FigCraft frame #3140 (`Position & Size`,
 * `Typography & Auto-Fit`, `Fill · Stroke · Shadow`, `Transition`, and primary Save button).
 */
export function ElementProps({
  element,
  template,
  isLiveTemplate,
  isDirty,
  autoShrinkMinPt,
  onChangeElement,
  onChangeStyle,
  onAlignElement,
  onChangeTemplate,
  onSave,
  onApplyLive
}: ElementPropsPanelProps) {
  const is_text_element =
    element !== null &&
    (element.type === 'content' ||
      element.type === 'text' ||
      element.type === 'copyright' ||
      element.type === 'timer');

  return (
    <aside className="studio-edit-right" aria-label="Element Inspector">
      <div className="studio-edit-pane-header">
        <span className="studio-edit-pane-title">Element Inspector</span>
        {element && <Badge tone="neutral">{formatElementKindLabel(element.type)}</Badge>}
      </div>

      <div className="studio-edit-live-banner">
        <span className="studio-edit-live-dot" aria-hidden="true" />
        <span>
          {isLiveTemplate
            ? 'Live template — updates output on Save'
            : 'Draft — click Save Template to persist'}
        </span>
      </div>

      <div className="studio-edit-inspector-scroll">
        {element ? (
          <>
            <section className="studio-edit-section">
              <div className="studio-edit-section-title">Position &amp; Size</div>
              <div className="studio-edit-grid-2">
                <NumberInput
                  label="X"
                  value={Number(element.x.toFixed(3))}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(val) => onChangeElement({ x: val })}
                />
                <NumberInput
                  label="Y"
                  value={Number(element.y.toFixed(3))}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(val) => onChangeElement({ y: val })}
                />
                <NumberInput
                  label="W"
                  value={Number(element.w.toFixed(3))}
                  min={0.04}
                  max={1}
                  step={0.01}
                  onChange={(val) => onChangeElement({ w: val })}
                />
                <NumberInput
                  label="H"
                  value={Number(element.h.toFixed(3))}
                  min={0.04}
                  max={1}
                  step={0.01}
                  onChange={(val) => onChangeElement({ h: val })}
                />
              </div>

              <div className="studio-edit-align-bar">
                {ALIGN_BUTTONS.map((btn) => (
                  <Button
                    key={btn.action}
                    size="sm"
                    variant="secondary"
                    onClick={() => onAlignElement(btn.action)}
                  >
                    {btn.label}
                  </Button>
                ))}
              </div>
            </section>

            {is_text_element && (
              <section className="studio-edit-section">
                <div className="studio-edit-section-title">Typography &amp; Auto-Fit</div>
                {(element.type === 'text' || element.type === 'copyright') && (
                  <TextInput
                    label="Text"
                    value={element.text ?? ''}
                    placeholder={element.type === 'copyright' ? 'CCLI / Copyright' : 'Heading text'}
                    onChange={(event) => onChangeElement({ text: event.target.value })}
                  />
                )}

                <div className="studio-edit-grid-2">
                  <div className="studio-edit-field">
                    <span className="studio-edit-field-label">Font</span>
                    <Select
                      ariaLabel="Font Family"
                      options={FONT_OPTIONS}
                      value={extractPrimaryFontFamily(element.style.fontFamily)}
                      onValueChange={(family) =>
                        onChangeStyle({ fontFamily: `${family}, sans-serif` })
                      }
                    />
                  </div>
                  <div className="studio-edit-field">
                    <span className="studio-edit-field-label">Weight</span>
                    <Select
                      ariaLabel="Font Weight"
                      options={WEIGHT_OPTIONS}
                      value={String(element.style.fontWeight ?? 600)}
                      onValueChange={(weight) => onChangeStyle({ fontWeight: Number(weight) })}
                    />
                  </div>
                </div>

                <div className="studio-edit-grid-2">
                  <NumberInput
                    label="Size (pt)"
                    value={element.style.fontSize ?? 64}
                    min={12}
                    max={160}
                    step={2}
                    onChange={(val) => onChangeStyle({ fontSize: val })}
                  />
                  <NumberInput
                    label="Line Height"
                    value={element.style.lineHeight ?? 1.25}
                    min={0.9}
                    max={2.2}
                    step={0.05}
                    onChange={(val) => onChangeStyle({ lineHeight: val })}
                  />
                </div>

                <div className="studio-edit-toggle-row">
                  <span className="studio-edit-field-label">
                    Auto-Shrink (min {element.style.minSize ?? autoShrinkMinPt}pt)
                  </span>
                  <Toggle
                    ariaLabel="Auto-Shrink"
                    checked={Boolean(element.style.autoShrink)}
                    onCheckedChange={(checked) =>
                      onChangeStyle({
                        autoShrink: checked,
                        minSize: element.style.minSize ?? autoShrinkMinPt
                      })
                    }
                  />
                </div>

                {element.style.autoShrink && (
                  <NumberInput
                    label="Min Size (pt)"
                    value={element.style.minSize ?? autoShrinkMinPt}
                    min={8}
                    max={72}
                    step={1}
                    onChange={(val) => onChangeStyle({ minSize: val })}
                  />
                )}

                <div className="studio-edit-align-3">
                  {(['left', 'center', 'right'] as const).map((align) => (
                    <Button
                      key={align}
                      size="sm"
                      variant={
                        (element.style.align ?? 'center') === align ? 'primary' : 'secondary'
                      }
                      onClick={() => onChangeStyle({ align })}
                    >
                      {align[0].toUpperCase() + align.slice(1)}
                    </Button>
                  ))}
                </div>

                <div className="studio-edit-toggle-row">
                  <span className="studio-edit-field-label">Uppercase</span>
                  <Toggle
                    ariaLabel="Uppercase"
                    checked={Boolean(element.style.uppercase)}
                    onCheckedChange={(checked) => onChangeStyle({ uppercase: checked })}
                  />
                </div>
              </section>
            )}

            <section className="studio-edit-section">
              <div className="studio-edit-section-title">Fill · Stroke · Shadow</div>
              {element.type === 'shape' ? (
                <>
                  <TextInput
                    label="Fill Color"
                    value={element.fill ?? 'rgba(13, 11, 8, 0.78)'}
                    onChange={(event) => onChangeElement({ fill: event.target.value })}
                  />
                  <TextInput
                    label="Border Stroke"
                    value={element.stroke ?? ''}
                    placeholder="#FFFFFF or rgba(...)"
                    onChange={(event) =>
                      onChangeElement({ stroke: event.target.value || undefined })
                    }
                  />
                  <NumberInput
                    label="Corner Radius"
                    value={element.radius ?? 0}
                    min={0}
                    max={120}
                    step={2}
                    onChange={(val) => onChangeElement({ radius: val })}
                  />
                </>
              ) : (
                <>
                  <TextInput
                    label="Text Color"
                    value={element.style.color ?? '#FFFFFF'}
                    onChange={(event) => onChangeStyle({ color: event.target.value })}
                  />
                  <TextInput
                    label="Text Stroke"
                    value={element.style.stroke ?? ''}
                    placeholder="2px #000000"
                    onChange={(event) =>
                      onChangeStyle({ stroke: event.target.value || undefined })
                    }
                  />
                  <TextInput
                    label="Text Shadow"
                    value={element.style.shadow ?? ''}
                    placeholder="0 4px 20px rgba(0, 0, 0, 0.75)"
                    onChange={(event) =>
                      onChangeStyle({ shadow: event.target.value || undefined })
                    }
                  />
                </>
              )}

              <NumberInput
                label="Opacity"
                value={element.opacity ?? 1}
                min={0.05}
                max={1}
                step={0.05}
                onChange={(val) => onChangeElement({ opacity: val })}
              />
            </section>
          </>
        ) : (
          <section className="studio-edit-section">
            <div className="studio-meta-label">Select a layer on the canvas to edit its properties.</div>
          </section>
        )}

        <section className="studio-edit-section">
          <div className="studio-edit-section-title">Template Transition</div>
          <div className="studio-edit-grid-2">
            <div className="studio-edit-field">
              <span className="studio-edit-field-label">Type</span>
              <Select
                ariaLabel="Transition Type"
                options={TRANSITION_OPTIONS}
                value={template.transition.type}
                onValueChange={(val) =>
                  onChangeTemplate({
                    transition: {
                      ...template.transition,
                      type: val === 'none' ? 'none' : 'fade'
                    }
                  })
                }
              />
            </div>
            <NumberInput
              label="Duration (ms)"
              value={template.transition.durationMs}
              min={0}
              max={3000}
              step={50}
              onChange={(val) =>
                onChangeTemplate({
                  transition: { ...template.transition, durationMs: val }
                })
              }
            />
          </div>
        </section>
      </div>

      <div className="studio-edit-inspector-footer">
        <Button
          variant="primary"
          size="md"
          data-testid="edit-save-template"
          onClick={onSave}
        >
          {isDirty ? 'Save Template *' : 'Save Template'}
        </Button>
        {!isLiveTemplate && (
          <Button
            variant="secondary"
            size="sm"
            data-testid="edit-apply-live"
            onClick={onApplyLive}
          >
            Apply to Live Output
          </Button>
        )}
      </div>
    </aside>
  );
}

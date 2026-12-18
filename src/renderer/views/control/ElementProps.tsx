/**
 * renderer/views/control/ElementProps -- Right-column element & template inspector for EditMode.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/* and shared/types; NEVER touches fs/IPC directly)
 * Invariant: Edits mutate the parent's draft state; changes publish to disk and live Output only on explicit Save.
 */
import IconLayoutAlignBottom from '@tabler/icons-react/icons/IconLayoutAlignBottom';
import IconLayoutAlignCenter from '@tabler/icons-react/icons/IconLayoutAlignCenter';
import IconLayoutAlignLeft from '@tabler/icons-react/icons/IconLayoutAlignLeft';
import IconLayoutAlignMiddle from '@tabler/icons-react/icons/IconLayoutAlignMiddle';
import IconLayoutAlignRight from '@tabler/icons-react/icons/IconLayoutAlignRight';
import IconLayoutAlignTop from '@tabler/icons-react/icons/IconLayoutAlignTop';
import { Fragment } from 'react';
import type { ReactNode } from 'react';
import type { LayoutElement, MediaItem, Template, TextStyle } from '../../../shared/types';
import type { AlignAction } from '../../render/geometry';
import { Badge, Button, NumberInput, Select, TextInput, Textarea, Toggle } from '../ui';
import type { SelectOption } from '../ui';
import { FontPicker } from './FontPicker';

export interface ElementPropsPanelProps {
  mode?: 'template' | 'slide';
  element: LayoutElement | null;
  template: Template;
  isLiveTemplate?: boolean;
  isDirty: boolean;
  readOnly?: boolean;
  autoShrinkMinPt: number;
  slideLines?: string[];
  mediaItems?: readonly MediaItem[];
  onChangeElement: (patch: Partial<LayoutElement>) => void;
  onChangeStyle: (patch: Partial<TextStyle>) => void;
  onAlignElement: (action: AlignAction) => void;
  onChangeTemplate?: (patch: Partial<Template>) => void;
  onChangeSlideLines?: (lines: string[]) => void;
  onSave: () => void;
  onApplyLive?: () => void;
}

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

const ALIGN_BUTTONS: Array<{ action: AlignAction; label: string; icon: ReactNode }> = [
  { action: 'left', label: 'Align Left', icon: <IconLayoutAlignLeft size={14} stroke={2} /> },
  { action: 'centerH', label: 'Center Horizontally', icon: <IconLayoutAlignCenter size={14} stroke={2} /> },
  { action: 'right', label: 'Align Right', icon: <IconLayoutAlignRight size={14} stroke={2} /> },
  { action: 'top', label: 'Align Top', icon: <IconLayoutAlignTop size={14} stroke={2} /> },
  { action: 'centerV', label: 'Center Vertically', icon: <IconLayoutAlignMiddle size={14} stroke={2} /> },
  { action: 'bottom', label: 'Align Bottom', icon: <IconLayoutAlignBottom size={14} stroke={2} /> }
];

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
  mode = 'template',
  element,
  template,
  isLiveTemplate = false,
  isDirty,
  readOnly = false,
  autoShrinkMinPt,
  slideLines,
  mediaItems = [],
  onChangeElement,
  onChangeStyle,
  onAlignElement,
  onChangeTemplate,
  onChangeSlideLines,
  onSave,
  onApplyLive
}: ElementPropsPanelProps) {
  const is_slide_mode = mode === 'slide';
  const is_locked = Boolean(element?.locked);
  const is_text_element =
    element !== null &&
    (element.type === 'content' ||
      element.type === 'text' ||
      element.type === 'copyright' ||
      element.type === 'timer');
  const is_media_element =
    element !== null && (element.type === 'image' || element.type === 'media');
  const matching_media = is_media_element
    ? mediaItems.filter((item) =>
        element.type === 'image' ? item.kind === 'image' : item.kind === 'video'
      )
    : [];
  const media_select_options: SelectOption[] = [
    { value: '__none__', label: 'Select from Media Bin…' },
    ...matching_media.map((item) => ({ value: item.mediaUrl, label: item.name }))
  ];
  const selected_media_value =
    element?.src && matching_media.some((item) => item.mediaUrl === element.src)
      ? element.src
      : '__none__';

  return (
    <aside className="studio-edit-right" aria-label="Element Inspector">
      <div className="studio-edit-pane-header">
        <span className="studio-edit-pane-title">Element Inspector</span>
        {element && <Badge tone="neutral">{formatElementKindLabel(element.type)}</Badge>}
      </div>

      <div className="studio-edit-live-banner" data-testid="edit-live-banner">
        <span className="studio-edit-live-dot" aria-hidden="true" />
        <span>
          {is_slide_mode
            ? 'Applies to output on re-select'
            : isLiveTemplate
              ? 'Live template — updates output on Save'
              : 'Draft — click Save Template to persist'}
        </span>
      </div>

      <div className="studio-edit-inspector-scroll">
        {element ? (
          <>
            {is_locked && (
              <section className="studio-edit-section">
                <div className="studio-edit-toggle-row">
                  <Badge tone="warning">Locked</Badge>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onChangeElement({ locked: false })}
                  >
                    Unlock Layer
                  </Button>
                </div>
              </section>
            )}

            <section className="studio-edit-section">
              <div className="studio-edit-section-title">Position &amp; Size</div>
              <div className="studio-edit-grid-2 studio-edit-grid-inline">
                <NumberInput
                  label="X"
                  suffix="%"
                  value={Math.round(element.x * 100)}
                  min={0}
                  max={100}
                  step={1}
                  disabled={is_locked}
                  onChange={(val) => onChangeElement({ x: val / 100 })}
                />
                <NumberInput
                  label="Y"
                  suffix="%"
                  value={Math.round(element.y * 100)}
                  min={0}
                  max={100}
                  step={1}
                  disabled={is_locked}
                  onChange={(val) => onChangeElement({ y: val / 100 })}
                />
                <NumberInput
                  label="W"
                  suffix="%"
                  value={Math.round(element.w * 100)}
                  min={4}
                  max={100}
                  step={1}
                  disabled={is_locked}
                  onChange={(val) => onChangeElement({ w: val / 100 })}
                />
                <NumberInput
                  label="H"
                  suffix="%"
                  value={Math.round(element.h * 100)}
                  min={4}
                  max={100}
                  step={1}
                  disabled={is_locked}
                  onChange={(val) => onChangeElement({ h: val / 100 })}
                />
              </div>

              <div className="studio-edit-align-bar">
                {ALIGN_BUTTONS.map((btn, index) => (
                  <Fragment key={btn.action}>
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={btn.label}
                      title={btn.label}
                      disabled={is_locked}
                      onClick={() => onAlignElement(btn.action)}
                    >
                      {btn.icon}
                    </Button>
                    {index === 2 && <span className="studio-edit-align-sep" aria-hidden="true" />}
                  </Fragment>
                ))}
              </div>

              <div className="studio-edit-grid-2">
                <NumberInput
                  label="Rotation (°)"
                  value={element.rotation ?? 0}
                  min={-180}
                  max={180}
                  step={1}
                  disabled={is_locked}
                  onChange={(val) => onChangeElement({ rotation: val || undefined })}
                />
              </div>
            </section>

            {is_slide_mode && element.type === 'content' && onChangeSlideLines && (
              <section className="studio-edit-section">
                <div className="studio-edit-section-title">Slide Content</div>
                <Textarea
                  label="Slide Lines"
                  rows={3}
                  value={(slideLines ?? []).join('\n')}
                  placeholder="Enter slide lines…"
                  onChange={(event) => onChangeSlideLines(event.target.value.split(/\r?\n/))}
                />
              </section>
            )}

            {is_media_element && (
              <section className="studio-edit-section">
                <div className="studio-edit-section-title">
                  {element.type === 'image' ? 'Image Source' : 'Video / Media Source'}
                </div>
                {matching_media.length > 0 && (
                  <div className="studio-edit-field">
                    <span className="studio-edit-field-label">Media Bin</span>
                    <Select
                      ariaLabel="Media Bin Source"
                      options={media_select_options}
                      value={selected_media_value}
                      onValueChange={(value) =>
                        onChangeElement({ src: value === '__none__' ? undefined : value })
                      }
                    />
                  </div>
                )}
                <TextInput
                  label="Source URL"
                  value={element.src ?? ''}
                  placeholder="media:///..."
                  onChange={(event) =>
                    onChangeElement({ src: event.target.value.trim() || undefined })
                  }
                />
                <div className="studio-edit-toggle-row">
                  <span className="studio-edit-field-label">Use as Slide Background</span>
                  <Toggle
                    ariaLabel="Use as Slide Background"
                    checked={Boolean(element.isBackground)}
                    onCheckedChange={(checked) =>
                      onChangeElement({
                        isBackground: checked,
                        ...(checked ? { x: 0, y: 0, w: 1, h: 1, z: 0 } : {})
                      })
                    }
                  />
                </div>
              </section>
            )}

            {is_text_element && (
              <section className="studio-edit-section">
                <div className="studio-edit-section-title">Typography &amp; Auto-Fit</div>
                {(element.type === 'text' || element.type === 'copyright') && (
                  <Textarea
                    className="studio-edit-text-area"
                    label="Text"
                    rows={3}
                    value={element.text ?? ''}
                    placeholder={element.type === 'copyright' ? 'CCLI / Copyright' : 'Heading text'}
                    onChange={(event) => onChangeElement({ text: event.target.value })}
                  />
                )}

                <div className="studio-edit-font-row">
                  <FontPicker
                    ariaLabel="Font Family"
                    value={element.style.fontFamily ?? 'Inter, sans-serif'}
                    onChange={(font_family_css) =>
                      onChangeStyle({ fontFamily: font_family_css })
                    }
                  />
                  <Select
                    ariaLabel="Font Weight"
                    options={WEIGHT_OPTIONS}
                    value={String(element.style.fontWeight ?? 600)}
                    onValueChange={(weight) => onChangeStyle({ fontWeight: Number(weight) })}
                  />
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
                    className="studio-edit-inline-field"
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
              {element.type === 'shape' || is_media_element ? (
                <>
                  {element.type === 'shape' && (
                    <TextInput
                      label="Fill Color"
                      value={element.fill ?? 'rgba(13, 11, 8, 0.78)'}
                      onChange={(event) => onChangeElement({ fill: event.target.value })}
                    />
                  )}
                  <TextInput
                    label="Border Stroke"
                    value={element.stroke ?? ''}
                    placeholder="#FFFFFF or rgba(...)"
                    onChange={(event) =>
                      onChangeElement({ stroke: event.target.value || undefined })
                    }
                  />
                  <TextInput
                    label="Box Shadow"
                    value={element.shadow ?? ''}
                    placeholder="0 12px 32px rgba(0, 0, 0, 0.45)"
                    onChange={(event) =>
                      onChangeElement({ shadow: event.target.value || undefined })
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

              <div className="studio-edit-grid-2">
                <NumberInput
                  label="Opacity"
                  value={element.opacity ?? 1}
                  min={0.05}
                  max={1}
                  step={0.05}
                  onChange={(val) => onChangeElement({ opacity: val })}
                />
              </div>
            </section>
          </>
        ) : (
          <section className="studio-edit-section">
            <div className="studio-meta-label">Select a layer on the canvas to edit its properties.</div>
          </section>
        )}

        {!is_slide_mode && onChangeTemplate && (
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
        )}
      </div>

      <div className="studio-edit-inspector-footer">
        <Button
          variant="primary"
          size="md"
          disabled={readOnly}
          data-testid={is_slide_mode ? 'slide-editor-save' : 'edit-save-template'}
          onClick={onSave}
        >
          {is_slide_mode
            ? isDirty
              ? 'Save Slide Override *'
              : 'Save Slide Override'
            : isDirty
              ? 'Save Template *'
              : 'Save Template'}
        </Button>
        {!is_slide_mode && onApplyLive && (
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

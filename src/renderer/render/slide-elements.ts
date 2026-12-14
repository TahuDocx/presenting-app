/**
 * renderer/render/slide-elements -- Pure per-slide layout override resolution, element creation/duplication/lock/hide, and presentation slide CRUD.
 * Layer: renderer/render  Rank: 1  (imports shared/types only; NEVER imports stores, DOM, or sibling Rank 1 files)
 * Invariant: All helpers are immutable and clamp fractional coordinates within [0, 1].
 */
import type {
  LayoutElement,
  LayoutElementType,
  Presentation,
  Section,
  Slide,
  Template
} from '../../shared/types';

export interface CreateSlideElementOptions {
  src?: string;
  text?: string;
  isBackground?: boolean;
}

export interface DuplicateElementResult {
  elements: LayoutElement[];
  duplicatedId: string | null;
}

export interface SlideOverridePatch {
  elements?: LayoutElement[] | null;
  lines?: string[];
}

export interface AddSlideResult {
  presentation: Presentation;
  newSlideId: string;
}

export interface DuplicateSlideResult {
  presentation: Presentation;
  duplicatedSlideId: string | null;
}

export interface DeleteSlideResult {
  presentation: Presentation;
  nextSlideId: string | null;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function allocateUniqueId(prefix: string, existing_ids: ReadonlySet<string>): string {
  let suffix = 1;
  while (existing_ids.has(`${prefix}-${suffix}`)) {
    suffix += 1;
  }
  return `${prefix}-${suffix}`;
}

/**
 * Deep-clone a single `LayoutElement` (including its `style` object).
 */
export function cloneLayoutElement(element: LayoutElement): LayoutElement {
  return {
    ...element,
    style: { ...element.style }
  };
}

/**
 * Deep-clone an array of `LayoutElement` items without mutating the source array.
 */
export function cloneLayoutElements(elements: readonly LayoutElement[]): LayoutElement[] {
  return elements.map((el) => cloneLayoutElement(el));
}

/**
 * Return true when a slide carries an explicit per-slide element override.
 */
export function hasSlideElementOverride(slide: Slide | null | undefined): boolean {
  return Boolean(slide && Array.isArray(slide.elements) && slide.elements.length > 0);
}

/**
 * Resolve the editable element list for a slide: its cloned per-slide `elements` if present,
 * otherwise a deep clone of `template.elements`.
 */
export function resolveSlideElements(
  slide: Slide | null | undefined,
  template: Template
): LayoutElement[] {
  if (hasSlideElementOverride(slide) && slide?.elements) {
    return cloneLayoutElements(slide.elements);
  }
  return cloneLayoutElements(template.elements);
}

/**
 * Create a new `LayoutElement` for any of the 7 supported element types with a unique ID and sensible defaults.
 */
export function createSlideElement(
  type: LayoutElementType,
  existing: readonly LayoutElement[],
  options: CreateSlideElementOptions = {}
): LayoutElement {
  const existing_ids = new Set(existing.map((el) => el.id));
  const id = allocateUniqueId(`el-${type}`, existing_ids);
  const max_z = existing.reduce((acc, el) => Math.max(acc, el.z), 0);
  const z = max_z + 1;

  switch (type) {
    case 'text':
      return {
        id,
        type: 'text',
        x: 0.15,
        y: 0.1,
        w: 0.7,
        h: 0.14,
        z,
        text: options.text ?? 'Heading Text',
        style: {
          fontFamily: 'Inter, sans-serif',
          fontSize: 48,
          fontWeight: 700,
          color: '#FFFFFF',
          align: 'center',
          lineHeight: 1.2,
          autoShrink: true,
          minSize: 16
        }
      };

    case 'shape':
      return {
        id,
        type: 'shape',
        x: 0.1,
        y: 0.2,
        w: 0.8,
        h: 0.56,
        z,
        fill: 'rgba(13, 11, 8, 0.68)',
        stroke: 'rgba(255, 255, 255, 0.18)',
        shadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
        radius: 16,
        style: {}
      };

    case 'image':
      return {
        id,
        type: 'image',
        x: options.isBackground ? 0 : 0.2,
        y: options.isBackground ? 0 : 0.18,
        w: options.isBackground ? 1 : 0.6,
        h: options.isBackground ? 1 : 0.54,
        z: options.isBackground ? 0 : z,
        ...(options.src ? { src: options.src } : {}),
        ...(options.isBackground ? { isBackground: true } : {}),
        radius: options.isBackground ? 0 : 10,
        style: {}
      };

    case 'media':
      return {
        id,
        type: 'media',
        x: options.isBackground ? 0 : 0.18,
        y: options.isBackground ? 0 : 0.18,
        w: options.isBackground ? 1 : 0.64,
        h: options.isBackground ? 1 : 0.56,
        z: options.isBackground ? 0 : z,
        ...(options.src ? { src: options.src } : {}),
        ...(options.isBackground ? { isBackground: true } : {}),
        radius: options.isBackground ? 0 : 10,
        style: {}
      };

    case 'copyright':
      return {
        id,
        type: 'copyright',
        x: 0.06,
        y: 0.88,
        w: 0.88,
        h: 0.08,
        z,
        text: options.text ?? 'CCLI Song #22025 · Public Domain',
        style: {
          fontFamily: 'Inter, sans-serif',
          fontSize: 22,
          fontWeight: 500,
          color: 'rgba(255, 255, 255, 0.72)',
          align: 'left',
          lineHeight: 1.2,
          autoShrink: true,
          minSize: 12
        }
      };

    case 'timer':
      return {
        id,
        type: 'timer',
        x: 0.72,
        y: 0.06,
        w: 0.22,
        h: 0.1,
        z,
        style: {
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 44,
          fontWeight: 700,
          color: '#F2BB2D',
          align: 'right',
          lineHeight: 1.1
        }
      };

    case 'content':
      return {
        id,
        type: 'content',
        x: 0.08,
        y: 0.14,
        w: 0.84,
        h: 0.72,
        z,
        style: {
          fontFamily: 'Inter, sans-serif',
          fontSize: 64,
          fontWeight: 600,
          color: '#FFFFFF',
          align: 'center',
          lineHeight: 1.25,
          shadow: '0 4px 20px rgba(0, 0, 0, 0.75)',
          autoShrink: true,
          minSize: 16
        }
      };
  }
}

/**
 * Duplicate an element by ID with a slight stage-clamped offset, top z-index, and unlocked state.
 */
export function duplicateSlideElement(
  elements: readonly LayoutElement[],
  element_id: string
): DuplicateElementResult {
  const source = elements.find((el) => el.id === element_id);
  if (!source) {
    return { elements: cloneLayoutElements(elements), duplicatedId: null };
  }

  const existing_ids = new Set(elements.map((el) => el.id));
  const new_id = allocateUniqueId(`${source.id}-copy`, existing_ids);
  const max_z = elements.reduce((acc, el) => Math.max(acc, el.z), 0);
  const copy: LayoutElement = {
    ...cloneLayoutElement(source),
    id: new_id,
    x: round4(clamp(source.x + 0.02, 0, Math.max(0, 1 - source.w))),
    y: round4(clamp(source.y + 0.02, 0, Math.max(0, 1 - source.h))),
    z: max_z + 1,
    locked: false
  };

  return {
    elements: [...cloneLayoutElements(elements), copy],
    duplicatedId: new_id
  };
}

/**
 * Toggle `locked` state on the matching element without mutating the source array.
 */
export function toggleElementLock(
  elements: readonly LayoutElement[],
  element_id: string
): LayoutElement[] {
  return elements.map((el) => {
    const cloned = cloneLayoutElement(el);
    if (cloned.id === element_id) {
      cloned.locked = !cloned.locked;
    }
    return cloned;
  });
}

/**
 * Toggle `hidden` state on the matching element without mutating the source array.
 */
export function toggleElementVisibility(
  elements: readonly LayoutElement[],
  element_id: string
): LayoutElement[] {
  return elements.map((el) => {
    const cloned = cloneLayoutElement(el);
    if (cloned.id === element_id) {
      cloned.hidden = !cloned.hidden;
    }
    return cloned;
  });
}

function cloneSlide(slide: Slide, next_id?: string): Slide {
  return {
    ...slide,
    id: next_id ?? slide.id,
    lines: [...slide.lines],
    ...(slide.elements ? { elements: cloneLayoutElements(slide.elements) } : {}),
    ...(slide.background ? { background: { ...slide.background } } : {}),
    ...(slide.verseSpans ? { verseSpans: slide.verseSpans.map((span) => ({ ...span })) } : {})
  };
}

function collectPresentationSlideIds(presentation: Presentation): Set<string> {
  const ids = new Set<string>();
  for (const section of presentation.sections) {
    for (const slide of section.slides) {
      ids.add(slide.id);
    }
  }
  return ids;
}

/**
 * Immutably apply per-slide `elements` (or `null` to reset to template) and/or `lines` to a slide by `slide_id`.
 */
export function applySlideOverrideToPresentation(
  presentation: Presentation,
  slide_id: string,
  patch: SlideOverridePatch
): Presentation {
  const next_sections: Section[] = presentation.sections.map((section) => ({
    ...section,
    slides: section.slides.map((slide) => {
      if (slide.id !== slide_id) {
        return cloneSlide(slide);
      }
      const next = cloneSlide(slide);
      if (patch.lines !== undefined) {
        next.lines = [...patch.lines];
      }
      if (patch.elements === null) {
        delete next.elements;
      } else if (patch.elements !== undefined) {
        next.elements = cloneLayoutElements(patch.elements);
      }
      return next;
    })
  }));

  return {
    ...presentation,
    tags: [...presentation.tags],
    collections: [...presentation.collections],
    sections: next_sections
  };
}

/**
 * Insert a new blank slide into a presentation right after `after_slide_id` (or at the end of the last section).
 */
export function addSlideToPresentation(
  presentation: Presentation,
  after_slide_id?: string | null
): AddSlideResult {
  const existing_ids = collectPresentationSlideIds(presentation);
  const new_slide_id = allocateUniqueId('slide', existing_ids);
  const total_slides = presentation.sections.reduce((acc, sec) => acc + sec.slides.length, 0);
  const new_slide: Slide = {
    id: new_slide_id,
    lines: [`Slide ${total_slides + 1}`]
  };

  if (presentation.sections.length === 0) {
    return {
      presentation: {
        ...presentation,
        tags: [...presentation.tags],
        collections: [...presentation.collections],
        sections: [{ id: 'sec-1', label: 'Slide 1', type: 'intro', slides: [new_slide] }]
      },
      newSlideId: new_slide_id
    };
  }

  let inserted = false;
  const next_sections = presentation.sections.map((section) => {
    const cloned_slides = section.slides.map((s) => cloneSlide(s));
    if (!inserted && after_slide_id) {
      const idx = cloned_slides.findIndex((s) => s.id === after_slide_id);
      if (idx >= 0) {
        cloned_slides.splice(idx + 1, 0, new_slide);
        inserted = true;
      }
    }
    return { ...section, slides: cloned_slides };
  });

  if (!inserted) {
    next_sections[next_sections.length - 1].slides.push(new_slide);
  }

  return {
    presentation: {
      ...presentation,
      tags: [...presentation.tags],
      collections: [...presentation.collections],
      sections: next_sections
    },
    newSlideId: new_slide_id
  };
}

/**
 * Duplicate a slide (preserving lines and custom element overrides) directly after the source slide.
 */
export function duplicateSlideInPresentation(
  presentation: Presentation,
  slide_id: string
): DuplicateSlideResult {
  const existing_ids = collectPresentationSlideIds(presentation);
  let duplicated_id: string | null = null;

  const next_sections = presentation.sections.map((section) => {
    const cloned_slides = section.slides.map((s) => cloneSlide(s));
    if (duplicated_id === null) {
      const idx = cloned_slides.findIndex((s) => s.id === slide_id);
      if (idx >= 0) {
        duplicated_id = allocateUniqueId(`${slide_id}-copy`, existing_ids);
        cloned_slides.splice(idx + 1, 0, cloneSlide(cloned_slides[idx], duplicated_id));
      }
    }
    return { ...section, slides: cloned_slides };
  });

  return {
    presentation: {
      ...presentation,
      tags: [...presentation.tags],
      collections: [...presentation.collections],
      sections: next_sections
    },
    duplicatedSlideId: duplicated_id
  };
}

/**
 * Remove a slide from a presentation while refusing to delete the last remaining slide.
 */
export function deleteSlideFromPresentation(
  presentation: Presentation,
  slide_id: string
): DeleteSlideResult {
  const flat_ids = presentation.sections.flatMap((sec) => sec.slides.map((s) => s.id));
  if (flat_ids.length <= 1 || !flat_ids.includes(slide_id)) {
    return {
      presentation: {
        ...presentation,
        tags: [...presentation.tags],
        collections: [...presentation.collections],
        sections: presentation.sections.map((sec) => ({
          ...sec,
          slides: sec.slides.map((s) => cloneSlide(s))
        }))
      },
      nextSlideId: flat_ids[0] ?? null
    };
  }

  const deleted_flat_idx = flat_ids.indexOf(slide_id);
  const remaining_ids = flat_ids.filter((id) => id !== slide_id);
  const next_slide_id =
    remaining_ids[Math.min(deleted_flat_idx, remaining_ids.length - 1)] ?? null;

  const next_sections = presentation.sections
    .map((sec) => ({
      ...sec,
      slides: sec.slides.filter((s) => s.id !== slide_id).map((s) => cloneSlide(s))
    }))
    .filter((sec) => sec.slides.length > 0);

  return {
    presentation: {
      ...presentation,
      tags: [...presentation.tags],
      collections: [...presentation.collections],
      sections: next_sections
    },
    nextSlideId: next_slide_id
  };
}

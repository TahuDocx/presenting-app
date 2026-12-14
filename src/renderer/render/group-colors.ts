/**
 * renderer/render/group-colors -- Section-type color registry, deck flattening, and transport decision math.
 * Layer: renderer/render  Rank: 1  (imports shared/types only; NEVER imports model/stores)
 * Invariant: Pure deterministic helpers with zero DOM, IPC, or store side effects.
 */
import { formatDeckCopyright } from '../../shared/lyrics';
import type {
  DeckItem,
  EndOfDeckAction,
  OutputArrangementSection,
  OutputDeckArrangement,
  OutputDeckSection,
  Section,
  SectionTypeDef,
  Slide,
  SlideContent,
  Song
} from '../../shared/types';

export const DEFAULT_SECTION_TYPES: SectionTypeDef[] = [
  { id: 'verse', label: 'Verse', colorToken: '--section-verse' },
  { id: 'chorus', label: 'Chorus', colorToken: '--section-chorus' },
  { id: 'bridge', label: 'Bridge', colorToken: '--section-bridge' },
  { id: 'pre-chorus', label: 'Pre-Chorus', colorToken: '--section-pre-chorus' },
  { id: 'tag', label: 'Tag', colorToken: '--section-tag' },
  { id: 'intro', label: 'Intro', colorToken: '--section-intro' },
  { id: 'outro', label: 'Outro', colorToken: '--section-outro' },
  { id: 'other', label: 'Other', colorToken: '--section-other' }
];

export interface FlatDeckSlide {
  flatIndex: number;
  sectionId: string;
  sectionLabel: string;
  sectionType: string;
  slideIndexInSection: number;
  isSectionStart: boolean;
  slide: Slide;
  content: SlideContent;
}

export type TransportDecision =
  | { action: 'present'; targetIndex: number }
  | { action: 'clear' }
  | { action: 'advance-item' }
  | { action: 'stop' };

/**
 * Resolve a section type definition by case-insensitive `id` or `label`, falling back to `'other'`.
 */
export function resolveSectionType(
  type_id: string,
  registry?: readonly SectionTypeDef[]
): SectionTypeDef {
  const source = registry && registry.length > 0 ? registry : DEFAULT_SECTION_TYPES;
  const needle = type_id.trim().toLowerCase();

  const exact = source.find(
    (item) => item.id.toLowerCase() === needle || item.label.toLowerCase() === needle
  );
  if (exact) {
    return exact;
  }

  const fallback_other = source.find(
    (item) => item.id.toLowerCase() === 'other' || item.label.toLowerCase() === 'other'
  );
  if (fallback_other) {
    return fallback_other;
  }

  return DEFAULT_SECTION_TYPES[DEFAULT_SECTION_TYPES.length - 1];
}

/**
 * Return the CSS color string (custom hex/color override or CSS variable token) for a section type.
 */
export function getSectionColorVar(
  type_id: string,
  registry?: readonly SectionTypeDef[]
): string {
  const found = resolveSectionType(type_id, registry);
  const custom_color = found.customColor?.trim();
  if (custom_color && custom_color.length > 0) {
    return custom_color;
  }
  return `var(${found.colorToken})`;
}

/**
 * Resolve sections in arrangement order (matching section id or label) when `deck.arrangement` is non-empty.
 */
export function resolveOrderedSections(deck: DeckItem): readonly Section[] {
  if (!deck.arrangement || deck.arrangement.length === 0) {
    return deck.sections;
  }

  const ordered: Section[] = [];
  for (const entry of deck.arrangement) {
    const trimmed = entry.trim().toLowerCase();
    const match =
      deck.sections.find((sec) => sec.id === entry) ??
      deck.sections.find((sec) => sec.label.toLowerCase() === trimmed);
    if (match) {
      ordered.push(match);
    }
  }
  return ordered;
}

/**
 * Build one-tap section jump metadata for the active deck (respecting arrangement repeats and active slide).
 */
export function buildOutputDeckSections(
  deck: DeckItem | null,
  section_types: readonly SectionTypeDef[],
  active_slide_index: number | null
): OutputDeckSection[] {
  if (!deck) {
    return [];
  }
  const ordered = resolveOrderedSections(deck);
  const result: OutputDeckSection[] = [];
  let cursor = 0;
  for (const section of ordered) {
    const start_index = cursor;
    const end_index = cursor + section.slides.length;
    if (section.slides.length > 0) {
      const is_active =
        active_slide_index !== null &&
        active_slide_index >= start_index &&
        active_slide_index < end_index;
      result.push({
        index: start_index,
        label: section.label,
        type: section.type,
        colorCss: getSectionColorVar(section.type, section_types),
        active: is_active
      });
    }
    cursor = end_index;
  }
  return result;
}

/**
 * Build one-way song arrangement metadata for wireless remotes (null for non-song or empty decks).
 */
export function buildOutputDeckArrangement(
  song: Song | null,
  section_types: readonly SectionTypeDef[],
  read_only = false
): OutputDeckArrangement | null {
  if (!song || song.sections.length === 0) {
    return null;
  }
  const available_sections: OutputArrangementSection[] = song.sections.map((section) => ({
    label: section.label,
    type: section.type,
    colorCss: getSectionColorVar(section.type, section_types)
  }));
  const has_custom = Boolean(song.arrangement && song.arrangement.length > 0);
  const order = has_custom
    ? [...song.arrangement!]
    : song.sections.map((section) => section.label);
  return {
    songSlug: song.slug,
    songTitle: song.title,
    availableSections: available_sections,
    order,
    hasCustomArrangement: has_custom,
    ...(read_only ? { readOnly: true } : {})
  };
}

/**
 * Flatten a deck's sections (respecting `deck.arrangement` when non-empty) into sequential `FlatDeckSlide` entries.
 */
export function buildFlatDeckSlides(deck: DeckItem | null): FlatDeckSlide[] {
  if (!deck) {
    return [];
  }

  const ordered_sections = resolveOrderedSections(deck);
  const formatted_copyright = formatDeckCopyright({
    copyright: deck.copyright,
    author: deck.author,
    ccli: deck.ccli
  });
  const total_slides = ordered_sections.reduce((acc, sec) => acc + sec.slides.length, 0);
  const flat_slides: FlatDeckSlide[] = [];

  for (const section of ordered_sections) {
    for (let slide_idx = 0; slide_idx < section.slides.length; slide_idx += 1) {
      const slide = section.slides[slide_idx];
      const slide_number = flat_slides.length + 1;
      flat_slides.push({
        flatIndex: flat_slides.length,
        sectionId: section.id,
        sectionLabel: section.label,
        sectionType: section.type,
        slideIndexInSection: slide_idx,
        isSectionStart: slide_idx === 0,
        slide,
        content: {
          id: slide.id,
          title: deck.title,
          ...(deck.key ? { songKey: deck.key } : {}),
          sectionLabel: section.label,
          sectionType: section.type,
          slideNumber: slide_number,
          totalSlides: total_slides,
          lines: slide.lines,
          ...(slide.notes ? { notes: slide.notes } : {}),
          copyright: formatted_copyright,
          elements: slide.elements,
          ...(slide.background ? { background: slide.background } : {}),
          ...(slide.verseSpans ? { verseSpans: slide.verseSpans } : {}),
          ...(slide.reference ? { reference: slide.reference } : {})
        }
      });
    }
  }

  return flat_slides;
}

/**
 * Map an `EndOfDeckAction` policy to the corresponding terminal `TransportDecision`.
 */
function resolveEndOfDeckDecision(end_of_deck_action: EndOfDeckAction): TransportDecision {
  switch (end_of_deck_action) {
    case 'clear':
      return { action: 'clear' };
    case 'advance':
      return { action: 'advance-item' };
    case 'stop':
      return { action: 'stop' };
  }
}

/**
 * Compute the next slide transport action (`present`, `clear`, `advance-item`, or `stop`)
 * given the flattened deck slides, current live index, direction, and end-of-deck policy.
 */
export function computeNextSlideAction(
  slides: readonly FlatDeckSlide[],
  current_index: number | null,
  direction: 'prev' | 'next' | 'next-group' | 'prev-group',
  end_of_deck_action: EndOfDeckAction
): TransportDecision {
  if (slides.length === 0) {
    return { action: 'stop' };
  }

  if (direction === 'prev') {
    if (current_index === null) {
      return { action: 'present', targetIndex: 0 };
    }
    if (current_index <= 0) {
      return { action: 'stop' };
    }
    return { action: 'present', targetIndex: Math.min(current_index - 1, slides.length - 1) };
  }

  if (current_index === null || current_index < 0) {
    return { action: 'present', targetIndex: 0 };
  }

  if (direction === 'prev-group') {
    if (current_index === 0) {
      return { action: 'stop' };
    }
    const safe_index = Math.min(current_index, slides.length - 1);
    const current_slide = slides[safe_index];
    if (!current_slide.isSectionStart) {
      // Mid-section: jump back to the start of the current section.
      let start_index = safe_index;
      while (start_index > 0 && !slides[start_index].isSectionStart) {
        start_index -= 1;
      }
      return { action: 'present', targetIndex: start_index };
    }
    // On a section start: jump to the start of the previous section.
    let prev_index = safe_index - 1;
    while (prev_index > 0 && !slides[prev_index].isSectionStart) {
      prev_index -= 1;
    }
    return { action: 'present', targetIndex: prev_index };
  }

  if (direction === 'next') {
    if (current_index + 1 < slides.length) {
      return { action: 'present', targetIndex: current_index + 1 };
    }
    return resolveEndOfDeckDecision(end_of_deck_action);
  }

  // direction === 'next-group'
  if (current_index >= slides.length) {
    return resolveEndOfDeckDecision(end_of_deck_action);
  }

  const current_section_id = slides[current_index].sectionId;
  for (let i = current_index + 1; i < slides.length; i += 1) {
    if (slides[i].sectionId !== current_section_id && slides[i].isSectionStart) {
      return { action: 'present', targetIndex: i };
    }
  }
  for (let i = current_index + 1; i < slides.length; i += 1) {
    if (slides[i].sectionId !== current_section_id) {
      return { action: 'present', targetIndex: i };
    }
  }

  return resolveEndOfDeckDecision(end_of_deck_action);
}

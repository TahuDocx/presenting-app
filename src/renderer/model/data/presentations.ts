/**
 * renderer/model/data/presentations -- Pure Presentation deck conversion, Quick Slide builder, filter helpers, and IPC callers.
 * Layer: renderer/model/data  Rank: 2  (imports shared/* only; NEVER imports model/stores)
 * Invariant: Pure helpers never mutate inputs; IPC callers never throw when preload bridge is absent.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import type {
  AppError,
  CreatePresentationInput,
  DeckItem,
  IpcResult,
  Presentation,
  PresentationListResult,
  PresentationSummary,
  SavePresentationInput,
  SlideContent
} from '../../../shared/types';

export interface PresentationCollectionCount {
  name: string;
  count: number;
}

export interface PresentationFilterInput {
  collection: string | null;
  tag: string | null;
  search: string;
  matchedSlugs?: readonly string[] | null;
}

export interface QuickSlideInput {
  title: string;
  body: string;
}

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

function toInternalError(err: unknown, fallback_message: string): AppError {
  return {
    code: 'INTERNAL',
    message: err instanceof Error && err.message ? err.message : fallback_message
  };
}

/**
 * Convert a stored `Presentation` into a renderable `DeckItem` (preserving slide elements and backgrounds).
 */
export function presentationToDeckItem(presentation: Presentation): DeckItem {
  return {
    id: `presentation:${presentation.slug}`,
    kind: 'presentation',
    title: presentation.title,
    sections: presentation.sections.map((section) => ({
      ...section,
      slides: section.slides.map((slide) => ({
        ...slide,
        lines: [...slide.lines],
        ...(slide.elements
          ? { elements: slide.elements.map((el) => ({ ...el, style: { ...el.style } })) }
          : {})
      }))
    }))
  };
}

/**
 * Build an instant `SlideContent` payload from Quick Slide title + multiline body text.
 */
export function buildQuickSlideContent(input: QuickSlideInput): SlideContent {
  const trimmed_title = input.title.trim();
  const body_lines = input.body
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const lines = trimmed_title ? [trimmed_title, ...body_lines] : body_lines;
  const resolved_title = trimmed_title || body_lines[0] || 'Quick Slide';

  return {
    id: `quick-slide-${Date.now().toString(36)}`,
    title: resolved_title,
    sectionLabel: 'Quick Slide',
    sectionType: 'other',
    slideNumber: 1,
    totalSlides: 1,
    lines
  };
}

/**
 * Collect distinct tags across non-corrupt presentations, sorted alphabetically.
 */
export function collectPresentationTags(presentations: readonly PresentationSummary[]): string[] {
  const by_lower = new Map<string, string>();
  for (const deck of presentations) {
    if (deck.corrupt) {
      continue;
    }
    for (const raw_tag of deck.tags) {
      const trimmed = raw_tag.trim();
      const key = trimmed.toLowerCase();
      if (trimmed && !by_lower.has(key)) {
        by_lower.set(key, trimmed);
      }
    }
  }
  return Array.from(by_lower.values()).sort((a, b) => a.localeCompare(b));
}

/**
 * Collect distinct collections across non-corrupt presentations with item counts, sorted alphabetically.
 */
export function collectPresentationCollections(
  presentations: readonly PresentationSummary[]
): PresentationCollectionCount[] {
  const counts = new Map<string, PresentationCollectionCount>();
  for (const deck of presentations) {
    if (deck.corrupt) {
      continue;
    }
    const seen = new Set<string>();
    for (const raw_col of deck.collections) {
      const trimmed = raw_col.trim();
      const key = trimmed.toLowerCase();
      if (!trimmed || seen.has(key)) {
        continue;
      }
      seen.add(key);
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { name: trimmed, count: 1 });
      }
    }
  }
  return Array.from(counts.values()).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Filter presentation summaries by optional collection, tag, and case-insensitive search query.
 */
export function filterPresentations(
  presentations: readonly PresentationSummary[],
  filter: PresentationFilterInput
): PresentationSummary[] {
  const target_col = filter.collection?.trim().toLowerCase() || null;
  const target_tag = filter.tag?.trim().toLowerCase() || null;
  const query = filter.search.trim().toLowerCase();
  const fts_order =
    query && Array.isArray(filter.matchedSlugs)
      ? new Map(filter.matchedSlugs.map((slug, idx) => [slug, idx]))
      : null;

  const filtered = presentations.filter((deck) => {
    if (target_col && !deck.collections.some((col) => col.toLowerCase() === target_col)) {
      return false;
    }
    if (target_tag && !deck.tags.some((tag) => tag.toLowerCase() === target_tag)) {
      return false;
    }
    if (!query) {
      return true;
    }
    if (fts_order) {
      return fts_order.has(deck.slug);
    }
    return (
      deck.title.toLowerCase().includes(query) ||
      deck.tags.some((tag) => tag.toLowerCase().includes(query)) ||
      deck.collections.some((col) => col.toLowerCase().includes(query)) ||
      (deck.previewLines?.some((line) => line.toLowerCase().includes(query)) ?? false)
    );
  });

  if (fts_order) {
    return filtered.sort(
      (a, b) => (fts_order.get(a.slug) ?? 0) - (fts_order.get(b.slug) ?? 0)
    );
  }
  return filtered;
}

export async function fetchPresentations(): Promise<IpcResult<PresentationListResult>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.listPresentations !== 'function') {
    return { ok: true, data: { presentations: [], corruptCount: 0 } };
  }
  try {
    return await bridge.listPresentations();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to list presentations') };
  }
}

export async function fetchPresentation(slug: string): Promise<IpcResult<Presentation>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.readPresentation !== 'function') {
    return { ok: false, error: { code: 'INTERNAL', message: 'Presentations bridge unavailable.' } };
  }
  try {
    return await bridge.readPresentation(slug);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to read presentation') };
  }
}

export async function createPresentationViaIpc(
  input: CreatePresentationInput
): Promise<IpcResult<Presentation>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.createPresentation !== 'function') {
    return { ok: false, error: { code: 'INTERNAL', message: 'Presentations bridge unavailable.' } };
  }
  try {
    return await bridge.createPresentation(input);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to create presentation') };
  }
}

export async function savePresentationViaIpc(
  input: SavePresentationInput
): Promise<IpcResult<Presentation>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.savePresentation !== 'function') {
    return { ok: false, error: { code: 'INTERNAL', message: 'Presentations bridge unavailable.' } };
  }
  try {
    return await bridge.savePresentation(input);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to save presentation') };
  }
}

export async function duplicatePresentationViaIpc(slug: string): Promise<IpcResult<Presentation>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.duplicatePresentation !== 'function') {
    return { ok: false, error: { code: 'INTERNAL', message: 'Presentations bridge unavailable.' } };
  }
  try {
    return await bridge.duplicatePresentation(slug);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to duplicate presentation') };
  }
}

export async function deletePresentationViaIpc(slug: string): Promise<IpcResult<void>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.deletePresentation !== 'function') {
    return { ok: false, error: { code: 'INTERNAL', message: 'Presentations bridge unavailable.' } };
  }
  try {
    return await bridge.deletePresentation(slug);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to delete presentation') };
  }
}

export async function setPresentationCollectionsViaIpc(
  slug: string,
  collections: string[]
): Promise<IpcResult<Presentation>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.setPresentationCollections !== 'function') {
    return { ok: false, error: { code: 'INTERNAL', message: 'Presentations bridge unavailable.' } };
  }
  try {
    return await bridge.setPresentationCollections(slug, collections);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to save presentation collections') };
  }
}

export async function convertSongToPresentationViaIpc(
  song_slug: string
): Promise<IpcResult<Presentation>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.convertSongToPresentation !== 'function') {
    return { ok: false, error: { code: 'INTERNAL', message: 'Presentations bridge unavailable.' } };
  }
  try {
    return await bridge.convertSongToPresentation(song_slug);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to convert song to presentation') };
  }
}

export async function revealPresentationInFolder(slug: string): Promise<IpcResult<void>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.revealPresentation !== 'function') {
    return { ok: false, error: { code: 'INTERNAL', message: 'Presentations bridge unavailable.' } };
  }
  try {
    return await bridge.revealPresentation(slug);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to reveal presentation folder') };
  }
}

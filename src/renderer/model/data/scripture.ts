/**
 * renderer/model/data/scripture -- Pure scripture slide/deck builders and typed preload IPC wrappers for M4 Bibles.
 * Layer: renderer/model/data  Rank: 2  (imports shared/ipc and shared/types only; NEVER imports model/stores)
 * Invariant: Splits passages by versesPerSlide, preserves optional superscript verseNumber spans, and normalizes IPC errors cleanly.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import type {
  AppError,
  BibleBook,
  BibleLookupResult,
  BibleTranslationInfo,
  BibleVerse,
  DeckItem,
  IpcResult,
  Slide,
  VerseSpan
} from '../../../shared/types';

export interface VersesToSlidesOptions {
  versesPerSlide: number;
  showVerseNumbers: boolean;
  translationAbbreviation?: string;
}

export interface VersesToDeckOptions extends VersesToSlidesOptions {
  translationId: string;
  translationAbbreviation: string;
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

function unavailableResult<T>(message: string): IpcResult<T> {
  return {
    ok: false,
    error: { code: 'INTERNAL', message }
  };
}

/**
 * Format a contiguous list of verses into a human-readable reference string (`John 3:16-18 (KJV)`).
 */
export function formatVerseRangeRef(
  verses: readonly BibleVerse[],
  translation_abbr?: string
): string {
  if (verses.length === 0) {
    return '';
  }

  const first = verses[0];
  const last = verses[verses.length - 1];
  const suffix = translation_abbr?.trim() ? ` (${translation_abbr.trim()})` : '';

  if (first.bookId === last.bookId && first.chapter === last.chapter) {
    const verse_span =
      first.verse === last.verse ? `${first.verse}` : `${first.verse}-${last.verse}`;
    return `${first.bookName} ${first.chapter}:${verse_span}${suffix}`;
  }

  return `${first.bookName} ${first.chapter}:${first.verse}-${last.chapter}:${last.verse}${suffix}`;
}

/**
 * Split Bible verses into presentation `Slide[]` chunks honoring `versesPerSlide` and `showVerseNumbers`.
 */
export function versesToSlides(
  verses: readonly BibleVerse[],
  options: VersesToSlidesOptions
): Slide[] {
  if (verses.length === 0) {
    return [];
  }

  const per_slide = Math.max(1, Math.min(10, Math.trunc(options.versesPerSlide) || 1));
  const slides: Slide[] = [];

  for (let offset = 0; offset < verses.length; offset += per_slide) {
    const chunk = verses.slice(offset, offset + per_slide);
    const reference = formatVerseRangeRef(chunk, options.translationAbbreviation);
    const verse_spans: VerseSpan[] = chunk.map((v) =>
      options.showVerseNumbers ? { verseNumber: v.verse, text: v.text } : { text: v.text }
    );
    const lines = chunk.map((v) => (options.showVerseNumbers ? `${v.verse} ${v.text}` : v.text));
    const slide_id = `bible-${chunk[0].bookId}-${chunk[0].chapter}-${chunk[0].verse}-${slides.length}`;

    slides.push({
      id: slide_id,
      lines,
      verseSpans: verse_spans,
      reference
    });
  }

  return slides;
}

/**
 * Build a render-ready `DeckItem` (`kind: 'bible'`) for `SlidesPanel` and `OutputStore`.
 */
export function versesToDeckItem(
  verses: readonly BibleVerse[],
  options: VersesToDeckOptions
): DeckItem {
  const reference_title =
    formatVerseRangeRef(verses, options.translationAbbreviation) || 'Scripture';
  const slides = versesToSlides(verses, options);
  const first = verses[0];

  return {
    id: `bible-${options.translationId}-${first?.bookId ?? 0}-${first?.chapter ?? 0}-${first?.verse ?? 0}`,
    kind: 'bible',
    title: reference_title,
    sections: [
      {
        id: `sec-bible-${first?.bookId ?? 0}-${first?.chapter ?? 0}`,
        label: reference_title,
        type: 'verse',
        slides
      }
    ]
  };
}

/**
 * Format Bible verses into plain text with header reference for OS clipboard copy.
 */
export function formatCopyPassageText(
  verses: readonly BibleVerse[],
  translation_abbr?: string
): string {
  if (verses.length === 0) {
    return '';
  }
  const header = formatVerseRangeRef(verses, translation_abbr);
  const body = verses.map((v) => `${v.verse} ${v.text}`).join('\n');
  return `${header}\n${body}`;
}

/**
 * List valid `.sqlite` Bible translations installed in `<library>/bibles/`.
 */
export async function fetchBibleTranslations(): Promise<IpcResult<BibleTranslationInfo[]>> {
  const bridge = getPresenterBridge();
  if (!bridge?.listBibleTranslations) {
    return { ok: true, data: [] };
  }
  try {
    return await bridge.listBibleTranslations();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to list Bible translations') };
  }
}

/**
 * Fetch the translation-driven ordered book table for `translation_id`.
 */
export async function fetchBibleBooks(translation_id: string): Promise<IpcResult<BibleBook[]>> {
  const bridge = getPresenterBridge();
  if (!bridge?.getBibleBooks) {
    return unavailableResult('Bible bridge is not available.');
  }
  try {
    return await bridge.getBibleBooks(translation_id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to load Bible books') };
  }
}

/**
 * Fetch all verses of a single `(book_id, chapter)` in `translation_id`.
 */
export async function fetchBibleChapter(
  translation_id: string,
  book_id: number,
  chapter: number
): Promise<IpcResult<BibleVerse[]>> {
  const bridge = getPresenterBridge();
  if (!bridge?.getBibleChapter) {
    return unavailableResult('Bible bridge is not available.');
  }
  try {
    return await bridge.getBibleChapter(translation_id, book_id, chapter);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to load Bible chapter') };
  }
}

/**
 * Lookup a typed scripture reference string (`John 3:16-18`) against `translation_id`.
 */
export async function lookupBibleReferenceViaIpc(
  translation_id: string,
  reference_query: string
): Promise<IpcResult<BibleLookupResult>> {
  const bridge = getPresenterBridge();
  if (!bridge?.lookupBibleReference) {
    return unavailableResult('Bible bridge is not available.');
  }
  try {
    return await bridge.lookupBibleReference(translation_id, reference_query);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to lookup Bible reference') };
  }
}

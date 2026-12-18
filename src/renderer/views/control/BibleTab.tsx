/**
 * renderer/views/control/BibleTab -- Bottom Bin offline SQLite Bible browser, typed reference bar, and scripture presenter.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, model/data/scripture, and control/settings/toasts stores)
 * Invariant: Zero raw HTML controls; translation switching reloads from the active translation's own book table and supports live versesPerSlide/superscript toggles.
 */
import IconBook from '@tabler/icons-react/icons/IconBook';
import IconCopy from '@tabler/icons-react/icons/IconCopy';
import IconPlayerPlay from '@tabler/icons-react/icons/IconPlayerPlay';
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent, MouseEvent as ReactMouseEvent } from 'react';
import type { BibleBook, BibleTranslationInfo, BibleVerse } from '../../../shared/types';
import {
  clearServiceDragPayload,
  writeServiceDragPayload
} from '../../model/data/playlists';
import {
  fetchBibleBooks,
  fetchBibleChapter,
  fetchBibleTranslations,
  formatCopyPassageText,
  formatVerseRangeRef,
  lookupBibleReferenceViaIpc
} from '../../model/data/scripture';
import { useControlStore } from '../../model/stores/control-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { centerScrollTop, selectionRunPositions } from '../../lib/list-scroll';
import { useToastsStore } from '../../model/stores/toasts-store';
import { Button, Chip, ContextMenu, EmptyState, Select, TextInput, Toggle } from '../ui';
import type { ContextMenuEntry, SelectOption } from '../ui';

const VERSES_PER_SLIDE_OPTIONS: SelectOption[] = [
  { value: '1', label: '1 verse' },
  { value: '2', label: '2 verses' },
  { value: '3', label: '3 verses' },
  { value: '4', label: '4 verses' },
  { value: '5', label: '5 verses' }
];

/** Scroll a list column so its selected row sits in the middle of the view. */
function centerSelectedRow(column: HTMLElement | null): void {
  const row = column?.querySelector<HTMLElement>('[data-selected="true"]');
  if (!column || !row) {
    return;
  }
  column.scrollTop = centerScrollTop(
    row.offsetTop,
    row.offsetHeight,
    column.clientHeight,
    column.scrollHeight
  );
}

function handleItemKeyDown(
  event: KeyboardEvent<HTMLDivElement>,
  on_activate: () => void
): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    on_activate();
  }
}

/**
 * Render the Bottom Bin Bible panel with translation selector & quick chips, typed reference bar,
 * Book -> Chapter -> Verse pickers (Shift+click range select), verse ContextMenu, and live preview.
 */
export function BibleTab() {
  const verses_per_slide = useSettingsStore((s) => s.library.versesPerSlide);
  const show_verse_numbers = useSettingsStore((s) => s.library.showVerseNumbers);
  const presentBibleVerses = useControlStore((s) => s.presentBibleVerses);
  const setBibleDisplaySettings = useControlStore((s) => s.setBibleDisplaySettings);
  const queueBibleToService = useControlStore((s) => s.queueBibleToService);
  const pushToast = useToastsStore((s) => s.pushToast);

  const [translations, setTranslations] = useState<BibleTranslationInfo[]>([]);
  const [loaded_translations, setLoadedTranslations] = useState(false);
  const [active_translation_id, setActiveTranslationId] = useState<string>('');
  const [books, setBooks] = useState<BibleBook[]>([]);
  const [active_book_id, setActiveBookId] = useState<number>(1);
  const [active_chapter, setActiveChapter] = useState<number>(1);
  const [chapter_verses, setChapterVerses] = useState<BibleVerse[]>([]);
  const [anchor_verse, setAnchorVerse] = useState<number | null>(null);
  const [range_start, setRangeStart] = useState<number | null>(null);
  const [range_end, setRangeEnd] = useState<number | null>(null);
  const [ref_input, setRefInput] = useState<string>('');
  const last_lookup_ref = useRef<string | null>(null);
  const books_col_ref = useRef<HTMLDivElement>(null);
  const chapters_col_ref = useRef<HTMLDivElement>(null);
  const verses_col_ref = useRef<HTMLDivElement>(null);
  const active_book_ref = useRef<number>(1);
  const active_chapter_ref = useRef<number>(1);
  active_book_ref.current = active_book_id;
  active_chapter_ref.current = active_chapter;

  const active_translation = useMemo(
    () => translations.find((item) => item.id === active_translation_id) ?? translations[0],
    [translations, active_translation_id]
  );
  const active_abbr = active_translation?.abbreviation ?? active_translation_id.toUpperCase();

  const active_book = useMemo(
    () => books.find((item) => item.id === active_book_id) ?? books[0],
    [books, active_book_id]
  );

  const selected_verses = useMemo(() => {
    if (chapter_verses.length === 0 || range_start === null || range_end === null) {
      return [];
    }
    const low = Math.min(range_start, range_end);
    const high = Math.max(range_start, range_end);
    return chapter_verses.filter((v) => v.verse >= low && v.verse <= high);
  }, [chapter_verses, range_start, range_end]);

  const verse_run_positions = useMemo(
    () =>
      selectionRunPositions(
        chapter_verses.map(
          (v) =>
            range_start !== null &&
            range_end !== null &&
            v.verse >= Math.min(range_start, range_end) &&
            v.verse <= Math.max(range_start, range_end)
        )
      ),
    [chapter_verses, range_start, range_end]
  );

  useEffect(() => {
    centerSelectedRow(books_col_ref.current);
  }, [books, active_book_id]);

  useEffect(() => {
    centerSelectedRow(chapters_col_ref.current);
  }, [books, active_book_id, active_chapter]);

  useEffect(() => {
    centerSelectedRow(verses_col_ref.current);
  }, [chapter_verses, range_start, range_end]);

  const loadChapterState = useCallback(
    async (
      translation_id: string,
      book_id: number,
      chapter: number,
      select_range?: { start: number; end: number; keepInput?: boolean }
    ): Promise<void> => {
      const res = await fetchBibleChapter(translation_id, book_id, chapter);
      if (!res.ok) {
        useToastsStore.getState().reportError(res.error, 'Failed to load Bible chapter');
        return;
      }

      const verses = res.data;
      setChapterVerses(verses);
      if (verses.length === 0) {
        setAnchorVerse(null);
        setRangeStart(null);
        setRangeEnd(null);
        return;
      }

      const target_start = select_range ? select_range.start : verses[0].verse;
      const target_end = select_range ? select_range.end : verses[0].verse;
      setAnchorVerse(target_start);
      setRangeStart(target_start);
      setRangeEnd(target_end);

      if (!select_range?.keepInput) {
        const subset = verses.filter((v) => v.verse >= target_start && v.verse <= target_end);
        setRefInput(formatVerseRangeRef(subset.length > 0 ? subset : [verses[0]]));
      }
    },
    []
  );

  const switchTranslation = useCallback(
    async (next_translation_id: string): Promise<void> => {
      setActiveTranslationId(next_translation_id);
      const books_res = await fetchBibleBooks(next_translation_id);
      if (!books_res.ok) {
        useToastsStore.getState().reportError(books_res.error, 'Failed to load Bible books');
        return;
      }
      const next_books = books_res.data;
      setBooks(next_books);

      if (last_lookup_ref.current) {
        const lookup_res = await lookupBibleReferenceViaIpc(
          next_translation_id,
          last_lookup_ref.current
        );
        if (lookup_res.ok) {
          const { reference, verses } = lookup_res.data;
          setActiveBookId(reference.bookId);
          setActiveChapter(reference.chapter);
          await loadChapterState(next_translation_id, reference.bookId, reference.chapter, {
            start: verses[0]?.verse ?? reference.verseStart,
            end: verses[verses.length - 1]?.verse ?? reference.verseStart,
            keepInput: true
          });
          return;
        }
      }

      const matching_book =
        next_books.find((item) => item.id === active_book_ref.current) ?? next_books[0];
      if (!matching_book) {
        setChapterVerses([]);
        return;
      }
      const clamped_chapter = Math.min(active_chapter_ref.current, matching_book.chapterCount);
      setActiveBookId(matching_book.id);
      setActiveChapter(clamped_chapter);
      await loadChapterState(next_translation_id, matching_book.id, clamped_chapter);
    },
    [loadChapterState]
  );

  useEffect(() => {
    let cancelled = false;
    void fetchBibleTranslations().then(async (res) => {
      if (cancelled) {
        return;
      }
      if (!res.ok) {
        setLoadedTranslations(true);
        useToastsStore.getState().reportError(res.error, 'Failed to load Bible translations');
        return;
      }
      setTranslations(res.data);
      setLoadedTranslations(true);
      const first = res.data[0];
      if (first) {
        await switchTranslation(first.id);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [switchTranslation]);

  const handleBookSelect = (book: BibleBook): void => {
    last_lookup_ref.current = null;
    setActiveBookId(book.id);
    setActiveChapter(1);
    void loadChapterState(active_translation_id, book.id, 1);
  };

  const handleChapterSelect = (chapter_num: number): void => {
    last_lookup_ref.current = null;
    setActiveChapter(chapter_num);
    void loadChapterState(active_translation_id, active_book_id, chapter_num);
  };

  const handleVerseClick = (
    event: ReactMouseEvent<HTMLDivElement>,
    verse_obj: BibleVerse
  ): void => {
    last_lookup_ref.current = null;
    if (event.shiftKey && anchor_verse !== null) {
      const low = Math.min(anchor_verse, verse_obj.verse);
      const high = Math.max(anchor_verse, verse_obj.verse);
      setRangeStart(low);
      setRangeEnd(high);
      const subset = chapter_verses.filter((v) => v.verse >= low && v.verse <= high);
      setRefInput(formatVerseRangeRef(subset));
      return;
    }

    setAnchorVerse(verse_obj.verse);
    setRangeStart(verse_obj.verse);
    setRangeEnd(verse_obj.verse);
    setRefInput(formatVerseRangeRef([verse_obj]));
  };

  const resolveContextTargetVerses = (verse_obj?: BibleVerse): BibleVerse[] => {
    if (!verse_obj) {
      return selected_verses;
    }
    if (
      range_start !== null &&
      range_end !== null &&
      verse_obj.verse >= Math.min(range_start, range_end) &&
      verse_obj.verse <= Math.max(range_start, range_end)
    ) {
      return selected_verses;
    }
    return [verse_obj];
  };

  const handleLookupSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const query = ref_input.trim();
    if (!query || !active_translation_id) {
      return;
    }

    const res = await lookupBibleReferenceViaIpc(active_translation_id, query);
    if (!res.ok) {
      pushToast({
        tone: 'warning',
        title: 'Scripture lookup failed',
        detail: res.error.message
      });
      return;
    }

    const { reference, verses } = res.data;
    last_lookup_ref.current = reference.normalizedRef;
    setRefInput(reference.normalizedRef);
    setActiveBookId(reference.bookId);
    setActiveChapter(reference.chapter);
    await loadChapterState(active_translation_id, reference.bookId, reference.chapter, {
      start: verses[0]?.verse ?? reference.verseStart,
      end: verses[verses.length - 1]?.verse ?? reference.verseStart,
      keepInput: true
    });
  };

  const buildVerseContextMenu = (target_verses: BibleVerse[]): ContextMenuEntry[] => [
    {
      id: 'bible-present-verses',
      label: 'Present Verse(s)',
      icon: <IconPlayerPlay size={14} stroke={2} />,
      disabled: target_verses.length === 0,
      onSelect: () => {
        presentBibleVerses(target_verses, active_translation_id, active_abbr, {
          presentFirst: true
        });
      }
    },
    {
      id: 'bible-add-service',
      label: 'Add to Service',
      icon: <IconPlus size={14} stroke={2} />,
      disabled: target_verses.length === 0,
      onSelect: () => {
        void queueBibleToService(target_verses, active_abbr, active_translation_id);
      }
    },
    {
      id: 'bible-copy-passage',
      label: 'Copy Reference & Text',
      icon: <IconCopy size={14} stroke={2} />,
      disabled: target_verses.length === 0,
      onSelect: () => {
        const text_to_copy = formatCopyPassageText(target_verses, active_abbr);
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(text_to_copy);
        }
        pushToast({
          tone: 'info',
          title: 'Copied scripture',
          detail: formatVerseRangeRef(target_verses, active_abbr)
        });
      }
    },
    { type: 'separator', id: 'bible-ctx-sep' },
    {
      type: 'submenu',
      id: 'bible-verses-per-slide-sub',
      label: 'Verses per Slide',
      items: [
        {
          type: 'radio-group',
          id: 'bible-vps-group',
          value: String(verses_per_slide),
          onValueChange: (next_value) => {
            void setBibleDisplaySettings({ versesPerSlide: Number(next_value) });
          },
          options: VERSES_PER_SLIDE_OPTIONS.map((opt) => ({
            id: `bible-vps-${opt.value}`,
            value: opt.value,
            label: opt.label
          }))
        }
      ]
    }
  ];

  if (loaded_translations && translations.length === 0) {
    return (
      <div className="studio-bible-empty" data-testid="bottom-panel-bible">
        <EmptyState
          icon={<IconBook size={24} stroke={1.75} />}
          title="No Bible translations installed"
          description="Place SQLite Bible databases in your library's bibles folder to browse and present scripture offline."
        />
      </div>
    );
  }

  const translation_options: SelectOption[] = translations.map((item) => ({
    value: item.id,
    label: item.abbreviation
  }));
  const quick_translations = translations.filter((item) => item.id !== active_translation_id);
  const chapter_count = active_book?.chapterCount ?? 0;
  const preview_heading = formatVerseRangeRef(selected_verses, active_abbr);

  return (
    <div className="studio-bible" data-testid="bottom-panel-bible">
      <div className="studio-bible-toolbar">
        <div className="studio-bible-translations">
          <Select
            ariaLabel="Bible translation"
            className="studio-bible-select"
            value={active_translation_id}
            options={translation_options}
            onValueChange={(next_id) => {
              void switchTranslation(next_id);
            }}
          />
          {quick_translations.map((item) => (
            <Chip
              key={item.id}
              className="studio-bible-quick-btn"
              selected={false}
              onClick={() => {
                void switchTranslation(item.id);
              }}
            >
              {item.abbreviation}
            </Chip>
          ))}
        </div>

        <form className="studio-bible-ref-form" onSubmit={(event) => void handleLookupSubmit(event)}>
          <div className="studio-bible-ref-wrap">
            <TextInput
              className="studio-bible-ref-input"
              value={ref_input}
              onChange={(event) => setRefInput(event.target.value)}
              placeholder="John 3:16-18 or Psalm 23"
              aria-label="Scripture reference"
              data-testid="bible-reference-input"
            />
            <span className="studio-bible-enter-hint studio-mono" aria-hidden="true">
              ↵
            </span>
          </div>
        </form>

        <div className="studio-bible-actions">
          <Button
            size="sm"
            variant="primary"
            disabled={selected_verses.length === 0}
            onClick={() =>
              presentBibleVerses(selected_verses, active_translation_id, active_abbr, {
                presentFirst: true
              })
            }
          >
            Present
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={selected_verses.length === 0}
            onClick={() => queueBibleToService(selected_verses, active_abbr)}
          >
            Add to Service
          </Button>
        </div>
      </div>

      <div className="studio-bible-subbar">
        <div className="studio-bible-options">
          <Select
            ariaLabel="Verses per slide"
            className="studio-bible-vps-select"
            value={String(verses_per_slide)}
            options={VERSES_PER_SLIDE_OPTIONS}
            onValueChange={(next_val) => {
              void setBibleDisplaySettings({ versesPerSlide: Number(next_val) });
            }}
          />
          <Toggle
            checked={show_verse_numbers}
            onCheckedChange={(checked) => {
              void setBibleDisplaySettings({ showVerseNumbers: checked });
            }}
            label="Superscript"
            ariaLabel="Superscript verse numbers"
          />
        </div>
        <span className="studio-meta-label studio-bible-hint">Shift+click range · Right-click options</span>
      </div>

      <div className="studio-bible-grid">
        <div
          className="studio-bible-col studio-bible-col--books"
          ref={books_col_ref}
          data-testid="bible-books-list"
          aria-label="Bible Books"
        >
          {books.map((book) => {
            const is_selected = book.id === active_book_id;
            return (
              <div
                key={book.id}
                role="button"
                tabIndex={0}
                className="studio-bible-item"
                data-selected={String(is_selected)}
                aria-pressed={is_selected}
                onClick={() => handleBookSelect(book)}
                onKeyDown={(event) => handleItemKeyDown(event, () => handleBookSelect(book))}
              >
                {book.name}
              </div>
            );
          })}
        </div>

        <div
          className="studio-bible-col studio-bible-col--chapters"
          ref={chapters_col_ref}
          data-testid="bible-chapters-list"
          aria-label="Bible Chapters"
        >
          {Array.from({ length: chapter_count }, (_, idx) => idx + 1).map((chapter_num) => {
            const is_selected = chapter_num === active_chapter;
            return (
              <div
                key={chapter_num}
                role="button"
                tabIndex={0}
                className="studio-bible-item studio-mono"
                data-selected={String(is_selected)}
                aria-pressed={is_selected}
                onClick={() => handleChapterSelect(chapter_num)}
                onKeyDown={(event) =>
                  handleItemKeyDown(event, () => handleChapterSelect(chapter_num))
                }
              >
                {`Ch ${chapter_num}`}
              </div>
            );
          })}
        </div>

        <div
          className="studio-bible-col studio-bible-col--verses"
          ref={verses_col_ref}
          data-testid="bible-verses-list"
          aria-label="Bible Verses"
        >
          {chapter_verses.map((verse_obj, verse_idx) => {
            const is_selected =
              range_start !== null &&
              range_end !== null &&
              verse_obj.verse >= Math.min(range_start, range_end) &&
              verse_obj.verse <= Math.max(range_start, range_end);
            const ctx_verses = resolveContextTargetVerses(verse_obj);

            return (
              <ContextMenu key={verse_obj.verse} items={buildVerseContextMenu(ctx_verses)}>
                <div
                  role="button"
                  tabIndex={0}
                  draggable
                  className="studio-bible-item studio-mono"
                  data-selected={String(is_selected)}
                  data-run={verse_run_positions[verse_idx] ?? undefined}
                  aria-pressed={is_selected}
                  onClick={(event) => handleVerseClick(event, verse_obj)}
                  onDoubleClick={() =>
                    presentBibleVerses(ctx_verses, active_translation_id, active_abbr, {
                      presentFirst: true
                    })
                  }
                  onDragStart={(event) => {
                    writeServiceDragPayload(event.dataTransfer, {
                      source: 'bible',
                      translationId: active_translation_id,
                      translationAbbreviation: active_abbr,
                      verses: ctx_verses
                    });
                  }}
                  onDragEnd={() => {
                    clearServiceDragPayload();
                  }}
                  onKeyDown={(event) =>
                    handleItemKeyDown(event, () =>
                      presentBibleVerses(ctx_verses, active_translation_id, active_abbr, {
                        presentFirst: true
                      })
                    )
                  }
                >
                  {`v. ${verse_obj.verse}`}
                </div>
              </ContextMenu>
            );
          })}
        </div>

        <ContextMenu items={buildVerseContextMenu(selected_verses)}>
          <div className="studio-bible-preview" data-testid="bible-passage-preview">
            {preview_heading && <div className="studio-bible-preview-ref">{preview_heading}</div>}
            <div className="studio-bible-preview-text">
              {selected_verses.map((verse_obj) => (
                <div key={verse_obj.verse} className="studio-bible-preview-verse">
                  {show_verse_numbers && (
                    <sup className="studio-bible-preview-num">{verse_obj.verse}</sup>
                  )}
                  <span>{verse_obj.text}</span>
                </div>
              ))}
            </div>
          </div>
        </ContextMenu>
      </div>
    </div>
  );
}

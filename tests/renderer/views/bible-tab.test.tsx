/**
 * tests/renderer/views/bible-tab -- Component & store tests for M4 Bottom Bin BibleTab, reference lookup, verse pickers, ContextMenu, and live OutputView superscripts.
 * Layer: tests/renderer  Rank: test  (TDD suite written before BibleTab implementation)
 * Invariant: Verifies translation switch (KJV/WEB), Book->Chapter->Verse browsing, Shift+click ranges, versesPerSlide + showVerseNumbers persistence, and dark verse ContextMenu.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type {
  BibleBook,
  BibleLookupResult,
  BibleTranslationInfo,
  BibleVerse,
  IpcResult,
  LibrarySettings,
  MachineSettings,
  OutputState
} from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { BibleTab } from '../../../src/renderer/views/control/BibleTab';
import { PreviewPanel } from '../../../src/renderer/views/control/PreviewPanel';
import { SlidesPanel } from '../../../src/renderer/views/control/SlidesPanel';
import { ToastHost } from '../../../src/renderer/views/ui';

beforeAll(() => {
  if (typeof Element !== 'undefined') {
    if (!Element.prototype.hasPointerCapture) {
      Element.prototype.hasPointerCapture = () => false;
    }
    if (!Element.prototype.setPointerCapture) {
      Element.prototype.setPointerCapture = () => {};
    }
    if (!Element.prototype.releasePointerCapture) {
      Element.prototype.releasePointerCapture = () => {};
    }
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }
  }
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
  }
});

const MOCK_TRANSLATIONS: BibleTranslationInfo[] = [
  { id: 'kjv', name: 'King James Version', abbreviation: 'KJV', language: 'en', bookCount: 2 },
  { id: 'web', name: 'World English Bible', abbreviation: 'WEB', language: 'en', bookCount: 2 }
];

const MOCK_BOOKS: BibleBook[] = [
  { id: 1, name: 'Genesis', shortName: 'Gen', aliases: ['gen'], chapterCount: 2 },
  { id: 43, name: 'John', shortName: 'John', aliases: ['jn', 'john'], chapterCount: 3 }
];

const VERSE_DB: Record<string, Record<string, BibleVerse[]>> = {
  kjv: {
    '1:1': [
      { bookId: 1, bookName: 'Genesis', chapter: 1, verse: 1, text: 'In the beginning God created the heaven and the earth.' },
      { bookId: 1, bookName: 'Genesis', chapter: 1, verse: 2, text: 'And the earth was without form, and void.' }
    ],
    '43:3': [
      { bookId: 43, bookName: 'John', chapter: 3, verse: 16, text: 'For God so loved the world, that he gave his only begotten Son.' },
      { bookId: 43, bookName: 'John', chapter: 3, verse: 17, text: 'For God sent not his Son into the world to condemn the world.' },
      { bookId: 43, bookName: 'John', chapter: 3, verse: 18, text: 'He that believeth on him is not condemned.' }
    ]
  },
  web: {
    '1:1': [
      { bookId: 1, bookName: 'Genesis', chapter: 1, verse: 1, text: 'In the beginning, God created the heavens and the earth.' }
    ],
    '43:3': [
      { bookId: 43, bookName: 'John', chapter: 3, verse: 16, text: 'For God so loved the world, that he gave his one and only Son.' },
      { bookId: 43, bookName: 'John', chapter: 3, verse: 17, text: 'For God didn’t send his Son into the world to judge the world.' },
      { bookId: 43, bookName: 'John', chapter: 3, verse: 18, text: 'He who believes in him is not judged.' }
    ]
  }
};

function installBibleMocks() {
  const saveLibrarySettings = vi.fn(
    async (patch: Partial<LibrarySettings>): Promise<IpcResult<LibrarySettings>> => ({
      ok: true,
      data: { ...useSettingsStore.getState().library, ...patch }
    })
  );

  const listBibleTranslations = vi.fn(
    async (): Promise<IpcResult<BibleTranslationInfo[]>> => ({ ok: true, data: MOCK_TRANSLATIONS })
  );
  const getBibleBooks = vi.fn(
    async (): Promise<IpcResult<BibleBook[]>> => ({ ok: true, data: MOCK_BOOKS })
  );
  const getBibleChapter = vi.fn(
    async (translation_id: string, book_id: number, chapter: number): Promise<IpcResult<BibleVerse[]>> => ({
      ok: true,
      data: VERSE_DB[translation_id]?.[`${book_id}:${chapter}`] ?? []
    })
  );
  const lookupBibleReference = vi.fn(
    async (translation_id: string, query: string): Promise<IpcResult<BibleLookupResult>> => {
      if (query.trim().toLowerCase() === 'john 3:16-18') {
        return {
          ok: true,
          data: {
            translationId: translation_id,
            translationAbbreviation: translation_id.toUpperCase(),
            reference: {
              bookId: 43,
              bookName: 'John',
              chapter: 3,
              verseStart: 16,
              verseEnd: 18,
              wholeChapter: false,
              normalizedRef: 'John 3:16-18'
            },
            verses: VERSE_DB[translation_id]['43:3']
          }
        };
      }
      return {
        ok: false,
        error: { code: 'NOT_FOUND', message: `Reference not found: "${query}"` }
      };
    }
  );

  const bridge: Partial<PresenterBridge> = {
    listBibleTranslations,
    getBibleBooks,
    getBibleChapter,
    lookupBibleReference,
    saveLibrarySettings,
    getSettings: vi.fn(async () => ({
      ok: true as const,
      data: {
        machine: {
          ...DEFAULT_MACHINE_FALLBACK,
          workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout }
        } as MachineSettings,
        library: { ...DEFAULT_LIBRARY_FALLBACK }
      }
    })),
    broadcastOutput: vi.fn(async (state: OutputState) => ({ ok: true as const, data: state }))
  };

  Object.defineProperty(window, 'presenter', {
    value: bridge,
    configurable: true,
    writable: true
  });

  return { saveLibrarySettings, lookupBibleReference };
}

describe('M4 BibleTab & Scripture Live Presentation', () => {
  beforeEach(() => {
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('looks_up_references_switches_translations_splits_verses_and_presents_superscripts_live', async () => {
    const user = userEvent.setup();
    const mocks = installBibleMocks();

    function ToastWrapper() {
      const toasts = useToastsStore((s) => s.toasts);
      const dismiss = useToastsStore((s) => s.dismissToast);
      return <ToastHost toasts={toasts} onDismiss={dismiss} />;
    }

    render(
      <>
        <SlidesPanel />
        <PreviewPanel />
        <BibleTab />
        <ToastWrapper />
      </>
    );

    await waitFor(() => {
      expect(screen.getByTestId('bible-books-list')).toHaveTextContent('Genesis');
    });

    // Typed reference bar lookup in KJV
    const ref_input = screen.getByTestId('bible-reference-input');
    await user.clear(ref_input);
    await user.type(ref_input, 'John 3:16-18{Enter}');

    await waitFor(() => {
      expect(screen.getByTestId('bible-passage-preview')).toHaveTextContent(
        'For God so loved the world, that he gave his only begotten Son.'
      );
    });

    // Quick chip switches to WEB and re-runs passage cleanly
    await user.click(screen.getByRole('button', { name: 'WEB' }));
    await waitFor(() => {
      expect(screen.getByTestId('bible-passage-preview')).toHaveTextContent(
        'For God so loved the world, that he gave his one and only Son.'
      );
    });

    // Change Verses per slide -> 2 and click Present
    await user.click(screen.getByRole('combobox', { name: 'Verses per slide' }));
    await user.click(await screen.findByRole('option', { name: '2 verses' }));
    expect(mocks.saveLibrarySettings).toHaveBeenCalledWith({ versesPerSlide: 2 });

    await user.click(screen.getByRole('button', { name: 'Present' }));

    await waitFor(() => {
      expect(useControlStore.getState().activeSlideIndex).toBe(0);
    });

    const preview = screen.getByTestId('preview-stage');
    expect(within(preview).getAllByTestId('output-verse-number').map((el) => el.textContent)).toEqual([
      '16',
      '17'
    ]);
    expect(within(preview).getByTestId('output-scripture-ref')).toHaveTextContent('John 3:16-17 (WEB)');

    // Toggling Superscript off immediately removes superscript verse numbers on live preview
    await user.click(screen.getByRole('switch', { name: 'Superscript verse numbers' }));
    expect(mocks.saveLibrarySettings).toHaveBeenCalledWith({ showVerseNumbers: false });
    await waitFor(() => {
      expect(within(preview).queryByTestId('output-verse-number')).not.toBeInTheDocument();
    });
  });

  it('browses_columns_with_Shift_range_opens_verse_ContextMenu_and_handles_invalid_refs', async () => {
    const user = userEvent.setup();
    installBibleMocks();

    function ToastWrapper() {
      const toasts = useToastsStore((s) => s.toasts);
      const dismiss = useToastsStore((s) => s.dismissToast);
      return <ToastHost toasts={toasts} onDismiss={dismiss} />;
    }

    render(
      <>
        <SlidesPanel />
        <PreviewPanel />
        <BibleTab />
        <ToastWrapper />
      </>
    );

    await waitFor(() => {
      expect(screen.getByTestId('bible-books-list')).toHaveTextContent('John');
    });

    await user.click(within(screen.getByTestId('bible-books-list')).getByRole('button', { name: 'John' }));
    await user.click(within(screen.getByTestId('bible-chapters-list')).getByRole('button', { name: 'Ch 3' }));

    const verses_list = screen.getByTestId('bible-verses-list');
    await waitFor(() => {
      expect(verses_list).toHaveTextContent('v. 16');
    });

    await user.click(within(verses_list).getByRole('button', { name: /v\. 16/i }));
    fireEvent.click(within(verses_list).getByRole('button', { name: /v\. 18/i }), { shiftKey: true });

    expect(screen.getByTestId('bible-passage-preview')).toHaveTextContent('John 3:16-18 (KJV)');

    // Right-click verse opens dark portaled ContextMenu with expected items
    fireEvent.contextMenu(within(verses_list).getByRole('button', { name: /v\. 16/i }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Present Verse(s)' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Add to Service' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Copy Reference & Text' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Verses per Slide' })).toBeInTheDocument();

    await user.click(within(menu).getByRole('menuitem', { name: 'Present Verse(s)' }));
    await waitFor(() => {
      expect(useControlStore.getState().activeSlideIndex).toBe(0);
    });

    // Invalid reference triggers warning toast without crashing
    const ref_input = screen.getByTestId('bible-reference-input');
    await user.clear(ref_input);
    await user.type(ref_input, 'NotABook 99:99{Enter}');
    expect(await screen.findByRole('status')).toHaveTextContent('Scripture lookup failed');
  });
});

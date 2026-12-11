/**
 * tests/renderer/lib/scripture -- Unit tests for pure scripture slide splitting, reference formatting, and superscript rendering in OutputView.
 * Layer: tests/renderer  Rank: test  (TDD suite written before model/data/scripture implementation)
 * Invariant: Verifies versesToSlides splits by versesPerSlide, preserves superscript vs plain verse spans, and renders cleanly through OutputView.
 */
import { createElement } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createInitialOutputState } from '../../../src/shared/types';
import type { BibleVerse } from '../../../src/shared/types';
import {
  formatCopyPassageText,
  formatVerseRangeRef,
  versesToDeckItem,
  versesToSlides
} from '../../../src/renderer/model/data/scripture';
import { OutputView } from '../../../src/renderer/render/OutputView';

const SAMPLE_VERSES: BibleVerse[] = [
  {
    bookId: 43,
    bookName: 'John',
    chapter: 3,
    verse: 16,
    text: 'For God so loved the world, that he gave his only begotten Son.'
  },
  {
    bookId: 43,
    bookName: 'John',
    chapter: 3,
    verse: 17,
    text: 'For God sent not his Son into the world to condemn the world.'
  },
  {
    bookId: 43,
    bookName: 'John',
    chapter: 3,
    verse: 18,
    text: 'He that believeth on him is not condemned.'
  }
];

describe('renderer/model/data/scripture & OutputView superscripts', () => {
  it('formats_single_and_range_verse_references_with_translation_abbreviation', () => {
    expect(formatVerseRangeRef([SAMPLE_VERSES[0]], 'KJV')).toBe('John 3:16 (KJV)');
    expect(formatVerseRangeRef(SAMPLE_VERSES, 'WEB')).toBe('John 3:16-18 (WEB)');
    expect(formatVerseRangeRef([])).toBe('');
  });

  it('splits_verses_into_slides_by_versesPerSlide_and_toggles_superscript_spans', () => {
    const slides_two_sup = versesToSlides(SAMPLE_VERSES, {
      versesPerSlide: 2,
      showVerseNumbers: true,
      translationAbbreviation: 'KJV'
    });
    expect(slides_two_sup).toHaveLength(2);
    expect(slides_two_sup[0].reference).toBe('John 3:16-17 (KJV)');
    expect(slides_two_sup[0].verseSpans).toEqual([
      { verseNumber: 16, text: SAMPLE_VERSES[0].text },
      { verseNumber: 17, text: SAMPLE_VERSES[1].text }
    ]);
    expect(slides_two_sup[1].reference).toBe('John 3:18 (KJV)');

    const slides_no_sup = versesToSlides(SAMPLE_VERSES, {
      versesPerSlide: 1,
      showVerseNumbers: false,
      translationAbbreviation: 'WEB'
    });
    expect(slides_no_sup).toHaveLength(3);
    expect(slides_no_sup[0].verseSpans).toEqual([{ text: SAMPLE_VERSES[0].text }]);
  });

  it('builds_DeckItem_and_formats_clipboard_text', () => {
    const deck = versesToDeckItem(SAMPLE_VERSES, {
      translationId: 'kjv',
      translationAbbreviation: 'KJV',
      versesPerSlide: 2,
      showVerseNumbers: true
    });
    expect(deck.kind).toBe('bible');
    expect(deck.title).toBe('John 3:16-18 (KJV)');
    expect(deck.sections).toHaveLength(1);
    expect(deck.sections[0].slides).toHaveLength(2);

    const copied = formatCopyPassageText(SAMPLE_VERSES, 'KJV');
    expect(copied).toContain('John 3:16-18 (KJV)');
    expect(copied).toContain('16 For God so loved the world');
  });

  it('renders_superscript_verse_numbers_and_reference_label_in_OutputView', () => {
    const slides = versesToSlides(SAMPLE_VERSES.slice(0, 2), {
      versesPerSlide: 2,
      showVerseNumbers: true,
      translationAbbreviation: 'KJV'
    });

    const state_with_sup = createInitialOutputState();
    state_with_sup.content = {
      id: slides[0].id,
      lines: slides[0].lines,
      verseSpans: slides[0].verseSpans,
      reference: slides[0].reference
    };

    const { rerender } = render(createElement(OutputView, { state: state_with_sup }));
    const sups = screen.getAllByTestId('output-verse-number');
    expect(sups.map((el) => el.textContent)).toEqual(['16', '17']);
    expect(screen.getByTestId('output-scripture-ref')).toHaveTextContent('John 3:16-17 (KJV)');

    const plain_slides = versesToSlides(SAMPLE_VERSES.slice(0, 2), {
      versesPerSlide: 2,
      showVerseNumbers: false,
      translationAbbreviation: 'KJV'
    });
    const state_without_sup = createInitialOutputState();
    state_without_sup.content = {
      id: plain_slides[0].id,
      lines: plain_slides[0].lines,
      verseSpans: plain_slides[0].verseSpans,
      reference: plain_slides[0].reference
    };

    rerender(createElement(OutputView, { state: state_without_sup }));
    expect(screen.queryByTestId('output-verse-number')).not.toBeInTheDocument();
    expect(screen.getByTestId('output-scripture-ref')).toHaveTextContent('John 3:16-17 (KJV)');
  });
});

/**
 * tests/renderer/render/group-colors -- Unit tests for section-type registry, deck flattening, and transport math.
 * Layer: tests/renderer  Rank: test  (verifies group-colors.ts Rank 1 pure logic)
 * Invariant: Pure tests fail before implementation and verify all end-of-deck and arrangement rules.
 */
import { describe, expect, it } from 'vitest';
import type { DeckItem, SectionTypeDef, Song } from '../../../src/shared/types';
import {
  DEFAULT_SECTION_TYPES,
  buildFlatDeckSlides,
  buildOutputDeckArrangement,
  computeNextSlideAction,
  getSectionColorVar,
  resolveSectionType
} from '../../../src/renderer/render/group-colors';

function makeSampleDeck(overrides: Partial<DeckItem> = {}): DeckItem {
  return {
    id: 'deck-1',
    kind: 'song',
    title: 'Sample Song',
    copyright: 'Public Domain',
    sections: [
      {
        id: 'sec-v1',
        label: 'Verse 1',
        type: 'verse',
        slides: [
          { id: 's1', lines: ['Line 1', 'Line 2'] },
          { id: 's2', lines: ['Line 3', 'Line 4'] }
        ]
      },
      {
        id: 'sec-c',
        label: 'Chorus',
        type: 'chorus',
        slides: [{ id: 's3', lines: ['Chorus line'] }]
      },
      {
        id: 'sec-b',
        label: 'Bridge',
        type: 'bridge',
        slides: [{ id: 's4', lines: ['Bridge line'] }]
      }
    ],
    ...overrides
  };
}

describe('group-colors registry', () => {
  it('exposes the 8 built-in section types with CSS variable tokens', () => {
    expect(DEFAULT_SECTION_TYPES.map((t) => t.id)).toEqual([
      'verse',
      'chorus',
      'bridge',
      'pre-chorus',
      'tag',
      'intro',
      'outro',
      'other'
    ]);
    for (const def of DEFAULT_SECTION_TYPES) {
      expect(def.colorToken).toBe(`--section-${def.id}`);
    }
  });

  it('resolveSectionType matches case-insensitively on id or label and falls back to other', () => {
    expect(resolveSectionType('CHORUS').id).toBe('chorus');
    expect(resolveSectionType('Pre-Chorus').id).toBe('pre-chorus');
    expect(resolveSectionType('unknown-type').id).toBe('other');

    const custom_registry: SectionTypeDef[] = [
      { id: 'custom-rap', label: 'Rap Verse', colorToken: '--section-verse', customColor: '#123456' },
      { id: 'other', label: 'Other', colorToken: '--section-other' }
    ];
    expect(resolveSectionType('rap verse', custom_registry).id).toBe('custom-rap');
    expect(resolveSectionType('missing', custom_registry).id).toBe('other');
  });

  it('getSectionColorVar prefers non-empty customColor over CSS var token', () => {
    expect(getSectionColorVar('verse')).toBe('var(--section-verse)');

    const custom_registry: SectionTypeDef[] = [
      { id: 'verse', label: 'Verse', colorToken: '--section-verse', customColor: '#FF5500' },
      { id: 'chorus', label: 'Chorus', colorToken: '--section-chorus', customColor: '   ' },
      { id: 'other', label: 'Other', colorToken: '--section-other' }
    ];
    expect(getSectionColorVar('verse', custom_registry)).toBe('#FF5500');
    expect(getSectionColorVar('chorus', custom_registry)).toBe('var(--section-chorus)');
  });
});

describe('buildFlatDeckSlides', () => {
  it('returns empty array for null deck', () => {
    expect(buildFlatDeckSlides(null)).toEqual([]);
  });

  it('flattens sections in order and builds SlideContent with section metadata', () => {
    const flat = buildFlatDeckSlides(makeSampleDeck());
    expect(flat).toHaveLength(4);

    expect(flat[0]).toMatchObject({
      flatIndex: 0,
      sectionId: 'sec-v1',
      sectionLabel: 'Verse 1',
      sectionType: 'verse',
      slideIndexInSection: 0,
      isSectionStart: true,
      content: {
        id: 's1',
        title: 'Sample Song',
        sectionLabel: 'Verse 1',
        lines: ['Line 1', 'Line 2'],
        copyright: 'Public Domain'
      }
    });
    expect(flat[1]).toMatchObject({
      flatIndex: 1,
      sectionId: 'sec-v1',
      slideIndexInSection: 1,
      isSectionStart: false
    });
    expect(flat[2]).toMatchObject({
      flatIndex: 2,
      sectionId: 'sec-c',
      isSectionStart: true
    });
    expect(flat[3]).toMatchObject({
      flatIndex: 3,
      sectionId: 'sec-b',
      isSectionStart: true
    });
  });

  it('respects non-empty deck.arrangement by section id or label', () => {
    const flat = buildFlatDeckSlides(
      makeSampleDeck({ arrangement: ['sec-c', 'Verse 1', 'sec-c'] })
    );
    expect(flat.map((s) => s.slide.id)).toEqual(['s3', 's1', 's2', 's3']);
    expect(flat.map((s) => s.flatIndex)).toEqual([0, 1, 2, 3]);
    expect(flat[1].isSectionStart).toBe(true);
    expect(flat[2].isSectionStart).toBe(false);
    expect(flat[3].isSectionStart).toBe(true);
  });

  it('propagates_slide_background_across_repeated_arrangement_sections', () => {
    const bg = { kind: 'image' as const, src: 'media://chorus-bg.png', fit: 'cover' as const };
    const deck = makeSampleDeck({
      ccli: '22025',
      arrangement: ['Chorus', 'Verse 1', 'Chorus']
    });
    deck.sections[1].slides[0].background = bg;

    const flat = buildFlatDeckSlides(deck);
    expect(flat[0].content.background).toEqual(bg);
    expect(flat[1].content.background).toBeUndefined();
    expect(flat[3].content.background).toEqual(bg);
    expect(flat[0].content.copyright).toBe('Public Domain · CCLI #22025');
  });
});

describe('computeNextSlideAction', () => {
  const slides = buildFlatDeckSlides(makeSampleDeck());

  it('returns stop when deck is empty', () => {
    expect(computeNextSlideAction([], null, 'next', 'clear')).toEqual({ action: 'stop' });
    expect(computeNextSlideAction([], 0, 'prev', 'stop')).toEqual({ action: 'stop' });
  });

  it('presents slide 0 when current_index is null for any direction', () => {
    expect(computeNextSlideAction(slides, null, 'prev', 'stop')).toEqual({
      action: 'present',
      targetIndex: 0
    });
    expect(computeNextSlideAction(slides, null, 'next', 'stop')).toEqual({
      action: 'present',
      targetIndex: 0
    });
    expect(computeNextSlideAction(slides, null, 'next-group', 'stop')).toEqual({
      action: 'present',
      targetIndex: 0
    });
  });

  it('handles prev at start and middle of deck', () => {
    expect(computeNextSlideAction(slides, 0, 'prev', 'clear')).toEqual({ action: 'stop' });
    expect(computeNextSlideAction(slides, 2, 'prev', 'stop')).toEqual({
      action: 'present',
      targetIndex: 1
    });
  });

  it('handles next within deck and end-of-deck policies', () => {
    expect(computeNextSlideAction(slides, 1, 'next', 'stop')).toEqual({
      action: 'present',
      targetIndex: 2
    });
    expect(computeNextSlideAction(slides, 3, 'next', 'stop')).toEqual({ action: 'stop' });
    expect(computeNextSlideAction(slides, 3, 'next', 'clear')).toEqual({ action: 'clear' });
    expect(computeNextSlideAction(slides, 3, 'next', 'advance')).toEqual({
      action: 'advance-item'
    });
  });

  it('handles next-group jumping to next section start and end-of-deck fallback', () => {
    // From slide 0 (Verse 1, slide 0) -> jumps to Chorus (index 2)
    expect(computeNextSlideAction(slides, 0, 'next-group', 'stop')).toEqual({
      action: 'present',
      targetIndex: 2
    });
    // From slide 2 (Chorus) -> jumps to Bridge (index 3)
    expect(computeNextSlideAction(slides, 2, 'next-group', 'stop')).toEqual({
      action: 'present',
      targetIndex: 3
    });
    // From slide 3 (Bridge, last section) -> follows end_of_deck_action
    expect(computeNextSlideAction(slides, 3, 'next-group', 'clear')).toEqual({ action: 'clear' });
    expect(computeNextSlideAction(slides, 3, 'next-group', 'advance')).toEqual({
      action: 'advance-item'
    });
    expect(computeNextSlideAction(slides, 3, 'next-group', 'stop')).toEqual({ action: 'stop' });
  });

  it('handles_prev_group_jumping_to_previous_section_start_or_current_section_start', () => {
    // From Bridge (3) -> Chorus start (2)
    expect(computeNextSlideAction(slides, 3, 'prev-group', 'stop')).toEqual({
      action: 'present',
      targetIndex: 2
    });
    // From Chorus (2) -> Verse 1 start (0)
    expect(computeNextSlideAction(slides, 2, 'prev-group', 'stop')).toEqual({
      action: 'present',
      targetIndex: 0
    });
    // From second slide inside Verse 1 (1) -> start of Verse 1 (0)
    expect(computeNextSlideAction(slides, 1, 'prev-group', 'stop')).toEqual({
      action: 'present',
      targetIndex: 0
    });
    // From first slide (0) -> stop
    expect(computeNextSlideAction(slides, 0, 'prev-group', 'stop')).toEqual({ action: 'stop' });
    // No live slide yet -> slide 0
    expect(computeNextSlideAction(slides, null, 'prev-group', 'stop')).toEqual({
      action: 'present',
      targetIndex: 0
    });
  });
});

describe('buildOutputDeckArrangement', () => {
  const sample_song: Song = {
    schemaVersion: 1,
    slug: 'amazing-grace',
    title: 'Amazing Grace',
    tags: [],
    collections: [],
    lyricsRaw: '',
    sections: [
      { id: 'sec-1', label: 'Verse 1', type: 'verse', slides: [{ id: 's1', lines: ['Line 1'] }] },
      { id: 'sec-2', label: 'Chorus', type: 'chorus', slides: [{ id: 's2', lines: ['Line 2'] }] }
    ]
  };

  it('returns_null_for_missing_or_empty_songs', () => {
    expect(buildOutputDeckArrangement(null, DEFAULT_SECTION_TYPES)).toBeNull();
    expect(
      buildOutputDeckArrangement({ ...sample_song, sections: [] }, DEFAULT_SECTION_TYPES)
    ).toBeNull();
  });

  it('builds_canonical_order_and_color_metadata_when_no_custom_arrangement_is_set', () => {
    expect(buildOutputDeckArrangement(sample_song, DEFAULT_SECTION_TYPES)).toEqual({
      songSlug: 'amazing-grace',
      songTitle: 'Amazing Grace',
      availableSections: [
        { label: 'Verse 1', type: 'verse', colorCss: 'var(--section-verse)' },
        { label: 'Chorus', type: 'chorus', colorCss: 'var(--section-chorus)' }
      ],
      order: ['Verse 1', 'Chorus'],
      hasCustomArrangement: false
    });
  });

  it('uses_custom_arrangement_and_propagates_read_only_flag', () => {
    const custom_song: Song = {
      ...sample_song,
      arrangement: ['Chorus', 'Verse 1', 'Chorus']
    };
    expect(buildOutputDeckArrangement(custom_song, DEFAULT_SECTION_TYPES, true)).toEqual({
      songSlug: 'amazing-grace',
      songTitle: 'Amazing Grace',
      availableSections: [
        { label: 'Verse 1', type: 'verse', colorCss: 'var(--section-verse)' },
        { label: 'Chorus', type: 'chorus', colorCss: 'var(--section-chorus)' }
      ],
      order: ['Chorus', 'Verse 1', 'Chorus'],
      hasCustomArrangement: true,
      readOnly: true
    });
  });
});

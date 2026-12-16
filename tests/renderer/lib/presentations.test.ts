/**
 * tests/renderer/lib/presentations -- Unit tests for pure Presentation deck conversion, Quick Slide builder, and filters.
 * Layer: tests/renderer  Rank: test  (verifies model/data/presentations Rank 2)
 * Invariant: Pure helpers never mutate inputs and produce valid DeckItem / SlideContent structures for OutputView.
 */
import { describe, expect, it } from 'vitest';
import {
  buildQuickSlideContent,
  collectPresentationCollections,
  collectPresentationTags,
  filterPresentations,
  presentationToDeckItem
} from '../../../src/renderer/model/data/presentations';
import type { Presentation, PresentationSummary } from '../../../src/shared/types';

describe('renderer/model/data/presentations', () => {
  it('converts_presentation_to_deck_item_preserving_sections_and_slide_elements', () => {
    const pres: Presentation = {
      schemaVersion: 1,
      slug: 'sunday-sermon',
      title: 'Sunday Sermon',
      tags: ['Sermon'],
      collections: ['Sermons'],
      createdAt: '2026-12-13T00:00:00.000Z',
      updatedAt: '2026-12-13T00:00:00.000Z',
      sections: [
        {
          id: 'sec-1',
          label: 'Title',
          type: 'intro',
          slides: [{ id: 's1', lines: ['For God So Loved', 'John 3:16'] }]
        }
      ]
    };

    const deck = presentationToDeckItem(pres);
    expect(deck.kind).toBe('presentation');
    expect(deck.id).toBe('presentation:sunday-sermon');
    expect(deck.title).toBe('Sunday Sermon');
    expect(deck.sections[0].slides[0].lines).toEqual(['For God So Loved', 'John 3:16']);
  });

  it('builds_quick_slide_content_from_title_and_multiline_body', () => {
    const content = buildQuickSlideContent({
      title: 'Welcome Home',
      body: 'Coffee & fellowship after service\n\nNursery is open in Room 104'
    });
    expect(content.title).toBe('Welcome Home');
    expect(content.sectionLabel).toBe('Quick Slide');
    expect(content.lines).toEqual([
      'Welcome Home',
      'Coffee & fellowship after service',
      'Nursery is open in Room 104'
    ]);
    expect(content.slideNumber).toBe(1);
    expect(content.totalSlides).toBe(1);

    const body_only = buildQuickSlideContent({ title: '   ', body: 'Line 1\nLine 2' });
    expect(body_only.lines).toEqual(['Line 1', 'Line 2']);
    expect(body_only.title).toBe('Line 1');
  });

  it('aggregates_tags_and_collections_and_filters_presentations', () => {
    const decks: PresentationSummary[] = [
      {
        slug: 'sermon-1',
        title: 'Sunday Sermon — John 3',
        tags: ['Sermon', 'Sunday AM'],
        collections: ['Sermons'],
        slideCount: 8,
        updatedAt: '2026-12-13T08:00:00.000Z'
      },
      {
        slug: 'welcome',
        title: 'Welcome Announcements',
        tags: ['Announcements', 'Sunday AM'],
        collections: ['Announcements'],
        slideCount: 5,
        updatedAt: '2026-12-12T08:00:00.000Z'
      }
    ];

    expect(collectPresentationTags(decks)).toEqual(['Announcements', 'Sermon', 'Sunday AM']);
    expect(collectPresentationCollections(decks)).toEqual([
      { name: 'Announcements', count: 1 },
      { name: 'Sermons', count: 1 }
    ]);
    expect(filterPresentations(decks, { collection: 'Sermons', tag: null, search: '' })).toHaveLength(1);
    expect(filterPresentations(decks, { collection: null, tag: 'Sunday AM', search: 'welcome' })).toEqual([
      decks[1]
    ]);

    const by_fts = filterPresentations(decks, {
      collection: null,
      tag: null,
      search: 'slide body text',
      matchedSlugs: ['welcome', 'sermon-1']
    });
    expect(by_fts.map((d) => d.slug)).toEqual(['welcome', 'sermon-1']);
  });
});

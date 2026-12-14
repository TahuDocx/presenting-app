/**
 * tests/renderer/render/slide-elements.test -- TDD unit tests for M23 per-slide element override, layer ops, and presentation slide CRUD helpers.
 * Layer: tests/renderer/render  Rank: test  (imports pure render/slide-elements and shared/types)
 * Invariant: Pure helpers never mutate input slides, templates, or presentations.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATE } from '../../../src/shared/types';
import type { LayoutElement, Presentation, Slide } from '../../../src/shared/types';
import {
  addSlideToPresentation,
  applySlideOverrideToPresentation,
  createSlideElement,
  deleteSlideFromPresentation,
  duplicateSlideElement,
  duplicateSlideInPresentation,
  hasSlideElementOverride,
  resolveSlideElements,
  toggleElementLock,
  toggleElementVisibility
} from '../../../src/renderer/render/slide-elements';

function makePresentation(): Presentation {
  return {
    schemaVersion: 1,
    slug: 'sunday-sermon',
    title: 'Sunday Sermon',
    tags: ['Sermon'],
    collections: ['Teaching'],
    createdAt: '2026-12-14T00:00:00.000Z',
    updatedAt: '2026-12-14T00:00:00.000Z',
    sections: [
      {
        id: 'sec-1',
        label: 'Intro',
        type: 'intro',
        slides: [
          { id: 'slide-1', lines: ['Welcome Home', 'Grace & Peace'] },
          {
            id: 'slide-2',
            lines: ['Point 1'],
            elements: [
              {
                id: 'custom-box',
                type: 'shape',
                x: 0.1,
                y: 0.2,
                w: 0.8,
                h: 0.6,
                z: 1,
                fill: 'rgba(13, 11, 8, 0.72)',
                radius: 16,
                style: {}
              }
            ]
          }
        ]
      }
    ]
  };
}

describe('slide-elements pure helpers (M23)', () => {
  it('resolves_template_elements_when_slide_has_no_override_and_clones_without_mutation', () => {
    const plain_slide: Slide = { id: 'slide-1', lines: ['Hello'] };
    expect(hasSlideElementOverride(plain_slide)).toBe(false);

    const resolved = resolveSlideElements(plain_slide, DEFAULT_TEMPLATE);
    expect(resolved).toHaveLength(DEFAULT_TEMPLATE.elements.length);
    expect(resolved[0].id).toBe(DEFAULT_TEMPLATE.elements[0].id);

    resolved[0].x = 0.42;
    resolved[0].style.fontSize = 99;
    expect(DEFAULT_TEMPLATE.elements[0].x).toBe(0.08);
    expect(DEFAULT_TEMPLATE.elements[0].style.fontSize).toBe(64);
  });

  it('resolves_per_slide_override_elements_when_present_and_resets_cleanly_to_template', () => {
    const deck = makePresentation();
    const overridden_slide = deck.sections[0].slides[1];
    expect(hasSlideElementOverride(overridden_slide)).toBe(true);

    const resolved = resolveSlideElements(overridden_slide, DEFAULT_TEMPLATE);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].id).toBe('custom-box');

    const reset_deck = applySlideOverrideToPresentation(deck, 'slide-2', { elements: null });
    expect(hasSlideElementOverride(reset_deck.sections[0].slides[1])).toBe(false);
    expect(reset_deck.sections[0].slides[1].elements).toBeUndefined();
    // Original deck remains immutable
    expect(deck.sections[0].slides[1].elements).toHaveLength(1);
  });

  it('creates_all_seven_layout_element_types_with_unique_ids_and_valid_defaults', () => {
    const types = ['content', 'text', 'shape', 'image', 'media', 'timer', 'copyright'] as const;
    const elements: LayoutElement[] = [];

    for (const type of types) {
      const created = createSlideElement(type, elements, {
        src: type === 'image' ? 'media:///photo.png' : type === 'media' ? 'media:///clip.mp4' : undefined
      });
      expect(created.type).toBe(type);
      expect(elements.some((el) => el.id === created.id)).toBe(false);
      expect(created.w).toBeGreaterThanOrEqual(0.04);
      expect(created.h).toBeGreaterThanOrEqual(0.04);
      if (type === 'image') {
        expect(created.src).toBe('media:///photo.png');
      }
      if (type === 'media') {
        expect(created.src).toBe('media:///clip.mp4');
      }
      elements.push(created);
    }

    expect(elements).toHaveLength(7);
    expect(new Set(elements.map((el) => el.id)).size).toBe(7);
  });

  it('duplicates_locks_and_hides_elements_without_mutating_source_array', () => {
    const base: LayoutElement[] = [
      {
        id: 'el-1',
        type: 'text',
        x: 0.2,
        y: 0.2,
        w: 0.5,
        h: 0.2,
        z: 1,
        locked: true,
        text: 'Title',
        style: { fontSize: 48 }
      }
    ];

    const dup = duplicateSlideElement(base, 'el-1');
    expect(dup.elements).toHaveLength(2);
    expect(dup.duplicatedId).not.toBeNull();
    const copy = dup.elements.find((el) => el.id === dup.duplicatedId)!;
    expect(copy.locked).toBe(false);
    expect(copy.z).toBe(2);
    expect(copy.x).toBeCloseTo(0.22, 4);
    expect(copy.y).toBeCloseTo(0.22, 4);

    const unlocked = toggleElementLock(dup.elements, 'el-1');
    expect(unlocked.find((el) => el.id === 'el-1')?.locked).toBe(false);
    expect(base[0].locked).toBe(true);

    const hidden = toggleElementVisibility(unlocked, 'el-1');
    expect(hidden.find((el) => el.id === 'el-1')?.hidden).toBe(true);
    expect(unlocked.find((el) => el.id === 'el-1')?.hidden).toBeUndefined();
  });

  it('adds_duplicates_and_deletes_presentation_slides_while_guarding_last_slide', () => {
    const deck = makePresentation();
    const added = addSlideToPresentation(deck, 'slide-1');
    expect(added.presentation.sections[0].slides).toHaveLength(3);
    expect(added.presentation.sections[0].slides[1].id).toBe(added.newSlideId);

    const dup = duplicateSlideInPresentation(added.presentation, 'slide-2');
    expect(dup.presentation.sections[0].slides).toHaveLength(4);
    expect(dup.duplicatedSlideId).not.toBeNull();

    const deleted = deleteSlideFromPresentation(dup.presentation, 'slide-2');
    expect(deleted.presentation.sections[0].slides).toHaveLength(3);
    expect(deleted.presentation.sections[0].slides.some((s) => s.id === 'slide-2')).toBe(false);

    // Guard: deleting the only remaining slide is a no-op
    const single_slide_deck: Presentation = {
      ...deck,
      sections: [{ id: 'sec-1', label: 'Slide 1', type: 'intro', slides: [{ id: 'only', lines: ['Hi'] }] }]
    };
    const guarded = deleteSlideFromPresentation(single_slide_deck, 'only');
    expect(guarded.presentation.sections[0].slides).toHaveLength(1);
    expect(guarded.nextSlideId).toBe('only');
  });
});

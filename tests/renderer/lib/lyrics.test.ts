/**
 * tests/renderer/lib/lyrics -- Unit tests for src/shared/lyrics parser, chord stripping, and ASCII slugifier.
 * Layer: tests/renderer  Rank: test  (verifies M3 structured lyrics parser and deterministic IDs)
 * Invariant: Non-English section labels default to 'other' unless mapped explicitly via sectionTypes; [Chord] and directives strip cleanly.
 */
import { describe, expect, it } from 'vitest';
import {
  allocateUniqueSlug,
  formatDeckCopyright,
  inferSectionTypeFromLabel,
  parseLyricsText,
  serializeLyrics,
  slideBackgroundKey,
  slugifyAscii,
  songToDeckItem,
  stripInlineChords
} from '../../../src/shared/lyrics';
import type { Song } from '../../../src/shared/types';

describe('shared/lyrics', () => {
  it('slugifies_unicode_punctuation_and_allocates_collision_suffixes', () => {
    expect(slugifyAscii('Amazing Grace!')).toBe('amazing-grace');
    expect(slugifyAscii('Kásih Bapa — (Live 2026)')).toBe('kasih-bapa-live-2026');
    expect(slugifyAscii('   ...   ')).toBe('untitled-song');

    const existing = new Set(['amazing-grace', 'amazing-grace-2']);
    expect(allocateUniqueSlug('Amazing Grace', existing)).toBe('amazing-grace-3');
    expect(allocateUniqueSlug('How Great', existing)).toBe('how-great');
  });

  it('strips_inline_ChordPro_markers_without_touching_non_chord_brackets', () => {
    expect(stripInlineChords('[G]Amazing [C/E]grace how [D7sus4]sweet the [Em7]sound')).toBe(
      'Amazing grace how sweet the sound'
    );
    expect(stripInlineChords('[G]  [D/F#]  [N.C.]')).toBe('');
    expect(stripInlineChords('Sing [all together] in [Am7]harmony')).toBe(
      'Sing [all together] in harmony'
    );
  });

  it('parses_metadata_headers_blank_line_splits_maxLinesPerSlide_and_chords', () => {
    const raw = [
      'Title: Kasih Bapa',
      'Author: Sidney Mohede',
      'Key: G',
      'CCLI: 551122',
      'Copyright: Insight Unlimited',
      '',
      '[Bait 1]',
      '[G]Line one of four',
      '[C]Line two of four',
      'Line three of four',
      'Line four of four',
      '',
      '[Reff]',
      '@note: Hold on last word',
      '@dwell: 4500',
      '\\@Special escaped line',
      '[D]Chorus line two'
    ].join('\n');

    const parsed = parseLyricsText(raw, {
      maxLinesPerSlide: 2,
      sectionTypes: {
        'Bait 1': 'verse',
        Reff: 'chorus'
      }
    });

    expect(parsed.title).toBe('Kasih Bapa');
    expect(parsed.author).toBe('Sidney Mohede');
    expect(parsed.key).toBe('G');
    expect(parsed.ccli).toBe('551122');
    expect(parsed.copyright).toBe('Insight Unlimited');
    expect(parsed.sections).toHaveLength(2);

    expect(parsed.sections[0]).toMatchObject({
      label: 'Bait 1',
      type: 'verse'
    });
    expect(parsed.sections[0].slides).toHaveLength(2);
    expect(parsed.sections[0].slides[0].lines).toEqual(['Line one of four', 'Line two of four']);
    expect(parsed.sections[0].slides[1].lines).toEqual([
      'Line three of four',
      'Line four of four'
    ]);

    expect(parsed.sections[1]).toMatchObject({
      label: 'Reff',
      type: 'chorus'
    });
    expect(parsed.sections[1].slides).toHaveLength(1);
    expect(parsed.sections[1].slides[0]).toMatchObject({
      notes: 'Hold on last word',
      dwellMs: 4500,
      lines: ['@Special escaped line', 'Chorus line two']
    });
  });

  it('auto_recognizes_English_and_Indonesian_section_names_with_explicit_override_precedence', () => {
    expect(inferSectionTypeFromLabel('Intro')).toBe('intro');
    expect(inferSectionTypeFromLabel('Pembukaan')).toBe('intro');
    expect(inferSectionTypeFromLabel('Verse 1')).toBe('verse');
    expect(inferSectionTypeFromLabel('Bait 2')).toBe('verse');
    expect(inferSectionTypeFromLabel('V1')).toBe('verse');
    expect(inferSectionTypeFromLabel('Pre-Chorus')).toBe('pre-chorus');
    expect(inferSectionTypeFromLabel('Pra-Reff')).toBe('pre-chorus');
    expect(inferSectionTypeFromLabel('Chorus')).toBe('chorus');
    expect(inferSectionTypeFromLabel('Reff')).toBe('chorus');
    expect(inferSectionTypeFromLabel('Korus')).toBe('chorus');
    expect(inferSectionTypeFromLabel('Ch')).toBe('chorus');
    expect(inferSectionTypeFromLabel('Bridge')).toBe('bridge');
    expect(inferSectionTypeFromLabel('Jembatan')).toBe('bridge');
    expect(inferSectionTypeFromLabel('Br 2')).toBe('bridge');
    expect(inferSectionTypeFromLabel('Tag')).toBe('tag');
    expect(inferSectionTypeFromLabel('Vamp')).toBe('tag');
    expect(inferSectionTypeFromLabel('Outro')).toBe('outro');
    expect(inferSectionTypeFromLabel('Ending')).toBe('outro');
    expect(inferSectionTypeFromLabel('Doa')).toBe('other');
    expect(inferSectionTypeFromLabel('Interlude')).toBe('other');

    const raw = [
      '[Intro]',
      'Line 0',
      '',
      '[Verse 1]',
      'Line A',
      '',
      '[Pre-Chorus]',
      'Line B1',
      '',
      '[Chorus]',
      'Line B',
      '',
      '[Bait 1]',
      'Line C',
      '',
      '[Reff]',
      'Line D',
      '',
      '[Jembatan]',
      'Line E',
      '',
      '[Tag]',
      'Line F',
      '',
      '[Outro]',
      'Line G',
      '',
      '[Doa]',
      'Line H'
    ].join('\n');

    const auto_parsed = parseLyricsText(raw);
    expect(auto_parsed.sections.map((s) => s.type)).toEqual([
      'intro',
      'verse',
      'pre-chorus',
      'chorus',
      'verse',
      'chorus',
      'bridge',
      'tag',
      'outro',
      'other'
    ]);
    expect(auto_parsed.title).toBe('Line 0');

    // Explicit overrides (including forcing back to 'other') always win over auto-recognition
    const overridden = parseLyricsText(raw, {
      sectionTypes: {
        'Verse 1': 'other',
        Reff: 'bridge'
      }
    });
    expect(overridden.sections.find((s) => s.label === 'Verse 1')?.type).toBe('other');
    expect(overridden.sections.find((s) => s.label === 'Reff')?.type).toBe('bridge');
    expect(overridden.sections.find((s) => s.label === 'Chorus')?.type).toBe('chorus');

    const with_fallback = parseLyricsText('Only one line\nSecond line', {
      titleFallback: 'My File Name'
    });
    expect(with_fallback.title).toBe('My File Name');
    expect(with_fallback.sections[0].label).toBe('Verse 1');
    expect(with_fallback.sections[0].type).toBe('verse');
  });

  it('maps_Song_to_DeckItem_preserving_metadata_and_arrangement', () => {
    const parsed = parseLyricsText('Title: Test Song\n\n[Verse 1]\nLine 1\n\n[Chorus]\nLine 2');
    const song: Song = {
      schemaVersion: 1,
      slug: 'test-song',
      title: parsed.title,
      author: 'Anon',
      key: 'C',
      ccli: '123',
      copyright: 'PD',
      tags: ['hymn'],
      collections: ['sunday'],
      arrangement: ['Verse 1', 'Chorus'],
      lyricsRaw: 'Title: Test Song',
      sections: parsed.sections
    };

    const deck = songToDeckItem(song);
    expect(deck).toEqual({
      id: 'test-song',
      kind: 'song',
      title: 'Test Song',
      author: 'Anon',
      key: 'C',
      ccli: '123',
      copyright: 'PD',
      sections: parsed.sections,
      arrangement: ['Verse 1', 'Chorus']
    });

    const start_blank = songToDeckItem(song, { emptySlide: 'start' });
    expect(start_blank.sections[0]).toEqual({
      id: 'sec-blank-start-test-song',
      label: 'Blank',
      type: 'other',
      slides: [{ id: 'test-song-blank-start', lines: [] }]
    });
    expect(start_blank.sections).toHaveLength(3);
    expect(start_blank.arrangement).toEqual(['Blank', 'Verse 1', 'Chorus']);

    const end_blank = songToDeckItem(song, { emptySlide: 'end' });
    expect(end_blank.sections[end_blank.sections.length - 1]).toEqual({
      id: 'sec-blank-end-test-song',
      label: 'Blank',
      type: 'other',
      slides: [{ id: 'test-song-blank-end', lines: [] }]
    });
    expect(end_blank.sections).toHaveLength(3);
    expect(end_blank.arrangement).toEqual(['Verse 1', 'Chorus', 'Blank']);

    const both_blank = songToDeckItem(song, { emptySlide: 'both' });
    expect(both_blank.sections).toHaveLength(4);
    expect(both_blank.sections[0].slides[0].lines).toEqual([]);
    expect(both_blank.sections[3].slides[0].lines).toEqual([]);
    expect(both_blank.arrangement).toEqual(['Blank', 'Verse 1', 'Chorus', 'Blank']);
  });

  it('serializes_lyrics_and_round_trips_headers_sections_notes_dwell_and_escaped_at_lines', () => {
    const source = [
      'Title: Kasih Bapa',
      'Author: Sidney Mohede',
      'Key: G',
      'CCLI: 551122',
      'Copyright: Insight Unlimited',
      '',
      '[Verse 1]',
      'Line one',
      'Line two',
      '',
      'Line three',
      'Line four',
      '',
      '[Chorus]',
      '@note: Hold softly',
      '@dwell: 4500',
      '\\@Special literal at line',
      'Chorus line two'
    ].join('\n');

    const first_parse = parseLyricsText(source, { maxLinesPerSlide: 2 });
    const serialized = serializeLyrics(first_parse);
    const second_parse = parseLyricsText(serialized, { maxLinesPerSlide: 2 });

    expect(second_parse).toEqual(first_parse);
    expect(serialized).toContain('Title: Kasih Bapa');
    expect(serialized).toContain('@note: Hold softly');
    expect(serialized).toContain('@dwell: 4500');
    expect(serialized).toContain('\\@Special literal at line');
  });

  it('maps_slideBackgrounds_by_section_label_and_slide_index_surviving_reorder_and_repeated_arrangement', () => {
    expect(slideBackgroundKey('Verse 1', 0)).toBe('Verse 1#1');
    expect(slideBackgroundKey('Chorus', 1)).toBe('Chorus#2');

    const bg_chorus = { kind: 'image' as const, src: 'media://sunset.png', fit: 'cover' as const };
    const bg_verse = {
      kind: 'video' as const,
      src: 'media://clouds.mp4',
      fit: 'cover' as const,
      muted: true,
      loop: true
    };
    const slide_backgrounds = {
      'Chorus#1': bg_chorus,
      'Verse 1#2': bg_verse,
      'Removed Section#1': { kind: 'image' as const, src: 'media://unused.png' }
    };

    // Reorder sections (Chorus first, then Verse 1) and repeat Chorus in arrangement.
    const reordered = parseLyricsText(
      'Title: Grace\n\n[Chorus]\nChorus line\n\n[Verse 1]\nV1 slide 1\n\nV1 slide 2'
    );
    const song: Song = {
      schemaVersion: 1,
      slug: 'grace',
      title: 'Grace',
      tags: [],
      collections: [],
      arrangement: ['Verse 1', 'Chorus', 'Chorus'],
      slideBackgrounds: slide_backgrounds,
      lyricsRaw: '',
      sections: reordered.sections
    };

    const deck = songToDeckItem(song);
    const chorus_sec = deck.sections.find((s) => s.label === 'Chorus');
    const verse_sec = deck.sections.find((s) => s.label === 'Verse 1');
    expect(chorus_sec?.slides[0].background).toEqual(bg_chorus);
    expect(verse_sec?.slides[0].background).toBeUndefined();
    expect(verse_sec?.slides[1].background).toEqual(bg_verse);
    expect(formatDeckCopyright({ copyright: 'Public Domain', ccli: '22025' })).toBe(
      'Public Domain · CCLI #22025'
    );
    expect(formatDeckCopyright({ copyright: 'CCLI #22025 · Public Domain', ccli: '22025' })).toBe(
      'CCLI #22025 · Public Domain'
    );
    expect(formatDeckCopyright({ author: 'John Newton', ccli: '22025' })).toBe(
      'John Newton · CCLI #22025'
    );
  });
});

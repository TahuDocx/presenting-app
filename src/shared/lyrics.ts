/**
 * shared/lyrics -- Pure structured lyrics parser, canonical serializer, ChordPro/directive stripper, section-type inference, and ASCII slugifier.
 * Layer: shared  Rank: 1  (imports shared/types only; never imports Node, Electron, or DOM APIs)
 * Invariant: Single source of truth for lyrics.txt parsing and serialization across renderer, storage, and search; explicit song.json sectionTypes override auto-recognition.
 */
import type { DeckItem, Section, Slide, Song, SongEmptySlideMode } from './types';

export interface SerializeLyricsInput {
  title?: string;
  author?: string;
  key?: string;
  ccli?: string;
  copyright?: string;
  sections: readonly Section[];
}

export interface SongToDeckOptions {
  emptySlide?: SongEmptySlideMode;
}

export interface ParseLyricsOptions {
  maxLinesPerSlide?: number;
  sectionTypes?: Record<string, string>;
  titleFallback?: string;
}

export interface ParsedLyrics {
  title: string;
  author?: string;
  key?: string;
  ccli?: string;
  copyright?: string;
  sections: Section[];
}

const CHORD_MARKER_RE =
  /\[([A-G][#b]?(?:(?:maj|min|m|dim|aug|sus|add|no|M)[0-9]*|[0-9]+|b[0-9]+|#[0-9]+)*(?:\/[A-G][#b]?)?|N\.C\.)\]/g;
const METADATA_HEADER_RE = /^(Title|Author|Key|CCLI|Copyright)\s*:\s*(.*)$/i;
const SECTION_HEADER_RE = /^\[([^\]]+)\]$/;
const NOTE_DIRECTIVE_RE = /^@note\s*:\s*(.*)$/i;
const DWELL_DIRECTIVE_RE = /^@dwell\s*:\s*(\d+)$/i;

const SECTION_TYPE_RULES: ReadonlyArray<{ type: string; pattern: RegExp }> = [
  {
    type: 'pre-chorus',
    pattern: /^(?:pre[\s-]?chorus|pre[\s-]?ch|pre[\s-]?reff?|pra[\s-]?reff?|pra[\s-]?korus|pre[\s-]?korus|lift)(?:\b|\d)/
  },
  {
    type: 'verse',
    pattern: /^(?:(?:verse|bait|stanza|ayat|kuplet)\b|v(?:\d|\b))/
  },
  {
    type: 'chorus',
    pattern: /^(?:(?:chorus|refrein|refrain|reff?|korus|koor)\b|ch(?:\d|\b))/
  },
  {
    type: 'bridge',
    pattern: /^(?:(?:bridge|jembatan)\b|br(?:\d|\b))/
  },
  {
    type: 'intro',
    pattern: /^(?:intro|introduction|pembukaan|awal|prelude)\b/
  },
  {
    type: 'outro',
    pattern: /^(?:outro|ending|penutup|akhir|coda|postlude)\b/
  },
  {
    type: 'tag',
    pattern: /^(?:tag|vamp|hook|ulangan)\b/
  }
];

/**
 * Infer a built-in section type id from English and Indonesian worship section labels (or `'other'` when unrecognized).
 */
export function inferSectionTypeFromLabel(label: string): string {
  const normalized = label
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (!normalized) {
    return 'other';
  }
  for (const rule of SECTION_TYPE_RULES) {
    if (rule.pattern.test(normalized)) {
      return rule.type;
    }
  }
  return 'other';
}

/**
 * Convert `input` into a URL/filesystem-safe lowercase ASCII slug with `-` separators.
 */
export function slugifyAscii(input: string): string {
  const normalized = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized.length > 0 ? normalized : 'untitled-song';
}

/**
 * Allocate a unique ASCII slug against `existing_slugs`, appending `-2`, `-3`, ... on collisions.
 */
export function allocateUniqueSlug(base_title: string, existing_slugs: ReadonlySet<string>): string {
  const base_slug = slugifyAscii(base_title);
  if (!existing_slugs.has(base_slug)) {
    return base_slug;
  }
  let suffix = 2;
  while (existing_slugs.has(`${base_slug}-${suffix}`)) {
    suffix += 1;
  }
  return `${base_slug}-${suffix}`;
}

/**
 * Remove inline ChordPro `[G]`, `[Am7]`, `[C/E]`, and `[N.C.]` markers for clean audience lyrics.
 */
export function stripInlineChords(line: string): string {
  return line.replace(CHORD_MARKER_RE, '').replace(/\s{2,}/g, ' ').trim();
}

function flushSlideChunk(
  chunk_raw_lines: readonly string[],
  section_id: string,
  target_slides: Slide[],
  max_lines_per_slide: number | undefined
): void {
  if (chunk_raw_lines.length === 0) {
    return;
  }

  const audience_lines: string[] = [];
  const note_lines: string[] = [];
  let dwell_ms: number | undefined;

  for (const raw_line of chunk_raw_lines) {
    const trimmed = raw_line.trim();
    const note_match = NOTE_DIRECTIVE_RE.exec(trimmed);
    if (note_match) {
      const note_text = note_match[1].trim();
      if (note_text) {
        note_lines.push(note_text);
      }
      continue;
    }

    const dwell_match = DWELL_DIRECTIVE_RE.exec(trimmed);
    if (dwell_match) {
      const parsed_dwell = Number(dwell_match[1]);
      if (Number.isInteger(parsed_dwell) && parsed_dwell > 0) {
        dwell_ms = parsed_dwell;
      }
      continue;
    }

    const unescaped_line = trimmed.startsWith('\\@') ? trimmed.slice(1) : raw_line;
    const stripped = stripInlineChords(unescaped_line);
    if (stripped.length > 0) {
      audience_lines.push(stripped);
    }
  }

  if (audience_lines.length === 0) {
    return;
  }

  const chunk_size =
    max_lines_per_slide !== undefined &&
    Number.isInteger(max_lines_per_slide) &&
    max_lines_per_slide >= 1
      ? max_lines_per_slide
      : audience_lines.length;

  const joined_notes = note_lines.length > 0 ? note_lines.join('\n') : undefined;

  for (let offset = 0; offset < audience_lines.length; offset += chunk_size) {
    const slice = audience_lines.slice(offset, offset + chunk_size);
    const slide_index = target_slides.length + 1;
    const slide: Slide = {
      id: `${section_id}-s${slide_index}`,
      lines: slice
    };
    if (offset === 0) {
      if (joined_notes !== undefined) {
        slide.notes = joined_notes;
      }
      if (dwell_ms !== undefined) {
        slide.dwellMs = dwell_ms;
      }
    }
    target_slides.push(slide);
  }
}

/**
 * Parse canonical `lyrics.txt` text into structured metadata and section/slide blocks.
 */
export function parseLyricsText(raw_text: string, options: ParseLyricsOptions = {}): ParsedLyrics {
  const normalized_text = raw_text.replace(/\r\n?/g, '\n');
  const lines = normalized_text.split('\n');

  let title: string | undefined;
  let author: string | undefined;
  let key: string | undefined;
  let ccli: string | undefined;
  let copyright: string | undefined;

  let line_index = 0;
  while (line_index < lines.length && lines[line_index].trim() === '') {
    line_index += 1;
  }

  while (line_index < lines.length) {
    const trimmed = lines[line_index].trim();
    if (trimmed === '' || SECTION_HEADER_RE.test(trimmed)) {
      break;
    }
    const header_match = METADATA_HEADER_RE.exec(trimmed);
    if (!header_match) {
      break;
    }
    const header_name = header_match[1].toLowerCase();
    const header_value = header_match[2].trim();
    if (header_value.length > 0) {
      if (header_name === 'title') title = header_value;
      else if (header_name === 'author') author = header_value;
      else if (header_name === 'key') key = header_value;
      else if (header_name === 'ccli') ccli = header_value;
      else if (header_name === 'copyright') copyright = header_value;
    }
    line_index += 1;
  }

  const sections: Section[] = [];
  let active_section: Section | null = null;
  let pending_chunk: string[] = [];

  const ensureSection = (label: string): Section => {
    const section_index = sections.length + 1;
    const section_id = `sec-${section_index}-${slugifyAscii(label)}`;
    const explicit_type = options.sectionTypes?.[label]?.trim();
    const section: Section = {
      id: section_id,
      label,
      type: explicit_type || inferSectionTypeFromLabel(label),
      slides: []
    };
    sections.push(section);
    return section;
  };

  const flushActiveChunk = (): void => {
    if (pending_chunk.length === 0) {
      return;
    }
    if (!active_section) {
      active_section = ensureSection('Verse 1');
    }
    flushSlideChunk(pending_chunk, active_section.id, active_section.slides, options.maxLinesPerSlide);
    pending_chunk = [];
  };

  for (; line_index < lines.length; line_index += 1) {
    const raw_line = lines[line_index];
    const trimmed = raw_line.trim();
    const section_match = SECTION_HEADER_RE.exec(trimmed);
    if (section_match && !CHORD_MARKER_RE.test(trimmed)) {
      CHORD_MARKER_RE.lastIndex = 0;
      flushActiveChunk();
      const label = section_match[1].trim() || `Section ${sections.length + 1}`;
      active_section = ensureSection(label);
      continue;
    }
    CHORD_MARKER_RE.lastIndex = 0;

    if (trimmed === '') {
      flushActiveChunk();
      continue;
    }

    pending_chunk.push(raw_line);
  }
  flushActiveChunk();

  const first_lyric_line = sections.flatMap((s) => s.slides).flatMap((sl) => sl.lines)[0];
  const resolved_title =
    title ??
    (options.titleFallback?.trim() || undefined) ??
    first_lyric_line ??
    'Untitled Song';

  return {
    title: resolved_title,
    ...(author ? { author } : {}),
    ...(key ? { key } : {}),
    ...(ccli ? { ccli } : {}),
    ...(copyright ? { copyright } : {}),
    sections
  };
}

/**
 * Build the canonical `song.json` `slideBackgrounds` key (`"<section label>#<1-based slide index>"`).
 */
export function slideBackgroundKey(section_label: string, slide_index_in_section: number): string {
  return `${section_label.trim()}#${slide_index_in_section + 1}`;
}

/**
 * Format deck copyright/CCLI metadata for `copyright` layout elements without duplicating an embedded CCLI number.
 */
export function formatDeckCopyright(meta: {
  copyright?: string;
  author?: string;
  ccli?: string;
}): string | undefined {
  const copyright = meta.copyright?.trim();
  const author = meta.author?.trim();
  const ccli = meta.ccli?.trim();
  const parts: string[] = [];

  if (copyright) {
    parts.push(copyright);
  } else if (author) {
    parts.push(author);
  }

  if (ccli && !(copyright && copyright.includes(ccli))) {
    parts.push(`CCLI #${ccli}`);
  }

  return parts.length > 0 ? parts.join(' \u00b7 ') : undefined;
}

/**
 * Serialize structured song metadata and sections back into canonical `lyrics.txt` form so
 * `parseLyricsText(serializeLyrics(parsed))` round-trips headers, sections, slides, `@note:`, `@dwell:`, and `\@` escapes.
 */
export function serializeLyrics(input: SerializeLyricsInput): string {
  const header_lines: string[] = [];
  if (input.title?.trim()) header_lines.push(`Title: ${input.title.trim()}`);
  if (input.author?.trim()) header_lines.push(`Author: ${input.author.trim()}`);
  if (input.key?.trim()) header_lines.push(`Key: ${input.key.trim()}`);
  if (input.ccli?.trim()) header_lines.push(`CCLI: ${input.ccli.trim()}`);
  if (input.copyright?.trim()) header_lines.push(`Copyright: ${input.copyright.trim()}`);

  const section_blocks: string[] = [];
  for (const section of input.sections) {
    if (section.id.startsWith('sec-blank-')) {
      continue;
    }
    const slide_blocks: string[] = [];
    for (const slide of section.slides) {
      const slide_lines: string[] = [];
      if (slide.notes) {
        for (const note_line of slide.notes.replace(/\r\n?/g, '\n').split('\n')) {
          const trimmed_note = note_line.trim();
          if (trimmed_note.length > 0) {
            slide_lines.push(`@note: ${trimmed_note}`);
          }
        }
      }
      if (slide.dwellMs !== undefined && Number.isInteger(slide.dwellMs) && slide.dwellMs > 0) {
        slide_lines.push(`@dwell: ${slide.dwellMs}`);
      }
      for (const line of slide.lines) {
        const trimmed_start = line.trimStart();
        if (trimmed_start.startsWith('@') || trimmed_start.startsWith('\\@')) {
          slide_lines.push(`\\${trimmed_start}`);
        } else {
          slide_lines.push(line);
        }
      }
      if (slide_lines.length > 0) {
        slide_blocks.push(slide_lines.join('\n'));
      }
    }
    const header = `[${section.label.trim()}]`;
    section_blocks.push(slide_blocks.length > 0 ? `${header}\n${slide_blocks.join('\n\n')}` : header);
  }

  const out_parts: string[] = [];
  if (header_lines.length > 0) {
    out_parts.push(header_lines.join('\n'));
  }
  if (section_blocks.length > 0) {
    out_parts.push(section_blocks.join('\n\n'));
  }

  return out_parts.length > 0 ? `${out_parts.join('\n\n')}\n` : '';
}

/**
 * Convert a parsed stored `Song` into a render-ready `DeckItem` for `SlidesPanel` and `OutputStore`.
 * Optionally injects a blank slide (`lines: []`) at start, end, or both based on `options.emptySlide`,
 * and attaches any persisted per-slide `slideBackgrounds` entries by `"<section label>#<n>"` key.
 */
export function songToDeckItem(song: Song, options: SongToDeckOptions = {}): DeckItem {
  const empty_mode = options.emptySlide ?? 'none';
  const include_start = empty_mode === 'start' || empty_mode === 'both';
  const include_end = empty_mode === 'end' || empty_mode === 'both';
  const slide_bgs = song.slideBackgrounds;

  const sections: Section[] = slide_bgs
    ? song.sections.map((section) => ({
        ...section,
        slides: section.slides.map((slide, slide_idx) => {
          const bg = slide_bgs[slideBackgroundKey(section.label, slide_idx)];
          return bg ? { ...slide, background: { ...bg } } : slide;
        })
      }))
    : [...song.sections];
  if (include_start) {
    sections.unshift({
      id: `sec-blank-start-${song.slug}`,
      label: 'Blank',
      type: 'other',
      slides: [{ id: `${song.slug}-blank-start`, lines: [] }]
    });
  }
  if (include_end) {
    sections.push({
      id: `sec-blank-end-${song.slug}`,
      label: 'Blank',
      type: 'other',
      slides: [{ id: `${song.slug}-blank-end`, lines: [] }]
    });
  }

  let arrangement: string[] | undefined;
  if (song.arrangement) {
    arrangement = [...song.arrangement];
    if (include_start) {
      arrangement.unshift('Blank');
    }
    if (include_end) {
      arrangement.push('Blank');
    }
  }

  return {
    id: song.slug,
    kind: 'song',
    title: song.title,
    ...(song.author ? { author: song.author } : {}),
    ...(song.key ? { key: song.key } : {}),
    ...(song.ccli ? { ccli: song.ccli } : {}),
    ...(song.copyright ? { copyright: song.copyright } : {}),
    sections,
    ...(arrangement ? { arrangement } : {})
  };
}

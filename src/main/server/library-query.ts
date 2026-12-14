/**
 * main/server/library-query -- Pure song search for phone remote `searchSongs` queries over SongSummary lists (M19).
 * Layer: main/server  Rank: 1  (imports shared/types only; zero electron, fs, or store imports)
 * Invariant: Case- and diacritic-insensitive title/author match; corrupt songs never reach the phone.
 */
import type { RemoteSongHit, SongSummary } from '../../shared/types';

export const REMOTE_SONG_SEARCH_LIMIT = 30;

/**
 * Fold text for matching: NFD-strip combining marks, lowercase, trim. Pure.
 */
function foldSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Return up to `limit` song hits whose title or author contains `text`, title-prefix matches first,
 * then alphabetical by title. Blank `text` returns the alphabetical library. Pure; does not modify `songs`.
 */
export function searchSongHits(
  songs: readonly SongSummary[],
  text: string,
  limit: number = REMOTE_SONG_SEARCH_LIMIT
): RemoteSongHit[] {
  const needle = foldSearchText(text);
  const ranked: Array<{ song: SongSummary; rank: number; title_key: string }> = [];

  for (const song of songs) {
    if (song.corrupt) {
      continue;
    }
    const title_key = foldSearchText(song.title);
    if (!needle) {
      ranked.push({ song, rank: 0, title_key });
      continue;
    }
    if (title_key.startsWith(needle)) {
      ranked.push({ song, rank: 0, title_key });
    } else if (title_key.includes(needle) || foldSearchText(song.author ?? '').includes(needle)) {
      ranked.push({ song, rank: 1, title_key });
    }
  }

  ranked.sort((a, b) => a.rank - b.rank || a.title_key.localeCompare(b.title_key));
  return ranked.slice(0, Math.max(0, limit)).map(({ song }) => ({
    slug: song.slug,
    title: song.title,
    ...(song.author ? { author: song.author } : {}),
    ...(song.key ? { key: song.key } : {})
  }));
}

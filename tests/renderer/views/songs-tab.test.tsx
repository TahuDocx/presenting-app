/**
 * tests/renderer/views/songs-tab -- Component tests for the M9.1 Songs Bottom Bin tab (collections sidebar + song table).
 * Layer: tests/renderer  Rank: test  (verifies views/control/SongsTab against control-store state)
 * Invariant: Songs tab shows the FigCraft `#4887` column set and adds a row to the service from its ACTION cell.
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SongSummary } from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useSettingsStore } from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { SongsTab, SongsTabHeaderActions } from '../../../src/renderer/views/control/SongsTab';

const SONGS: SongSummary[] = [
  {
    slug: 'amazing-grace',
    title: 'Amazing Grace',
    author: 'John Newton',
    key: 'G',
    tags: ['Hymn', 'Worship'],
    collections: ['Sunday Worship'],
    slideCount: 12,
    lastPresentedAt: new Date().toISOString()
  },
  {
    slug: 'holy-forever',
    title: 'Holy Forever',
    author: 'Chris Tomlin',
    key: 'C',
    tags: ['Worship'],
    collections: [],
    slideCount: 11
  }
];

describe('M9.1 Songs Bottom Bin tab', () => {
  beforeEach(() => {
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
  });

  it('renders_collections_sidebar_and_song_table_columns_with_row_values', () => {
    useControlStore.setState({ songs: SONGS });
    render(
      <>
        <SongsTabHeaderActions />
        <SongsTab />
      </>
    );

    const panel = screen.getByTestId('bottom-panel-songs');
    const headers = within(panel)
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent);
    expect(headers).toEqual(['TITLE', 'AUTHOR', 'KEY', 'TAGS', 'SLIDES', 'LAST USED', 'ACTION']);

    const sidebar = screen.getByRole('navigation', { name: 'Song Collections' });
    expect(within(sidebar).getByRole('button', { name: /All Songs\s*2/ })).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: /Sunday Worship\s*1/ })).toBeInTheDocument();

    const row = screen.getByTestId('library-song-amazing-grace');
    expect(within(row).getByText('John Newton')).toBeInTheDocument();
    expect(within(row).getByText('Hymn · Worship')).toBeInTheDocument();
    expect(within(row).getByText('12')).toBeInTheDocument();
    expect(within(row).getByText('Today')).toBeInTheDocument();
    expect(within(screen.getByTestId('library-song-holy-forever')).getByText('—')).toBeInTheDocument();

    expect(screen.getByText('2 songs')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New Song' })).toBeInTheDocument();
  });

  it('adds_a_song_to_the_service_from_the_ACTION_cell_without_selecting_it', async () => {
    const user = userEvent.setup();
    const addSongToServiceMock = vi.fn(async () => {});
    const selectSongMock = vi.fn(async () => {});
    useControlStore.setState({
      songs: SONGS,
      addSongToService: addSongToServiceMock,
      selectSong: selectSongMock
    });
    render(
      <>
        <SongsTabHeaderActions />
        <SongsTab />
      </>
    );

    const row = screen.getByTestId('library-song-holy-forever');
    await user.click(within(row).getByRole('button', { name: 'Add Holy Forever to Service' }));

    expect(addSongToServiceMock).toHaveBeenCalledWith(SONGS[1]);
    expect(selectSongMock).not.toHaveBeenCalled();
  });

  it('filters_by_sidebar_collection_and_back_to_all_songs', async () => {
    const user = userEvent.setup();
    useControlStore.setState({ songs: SONGS });
    render(
      <>
        <SongsTabHeaderActions />
        <SongsTab />
      </>
    );

    const sidebar = screen.getByRole('navigation', { name: 'Song Collections' });
    await user.click(within(sidebar).getByRole('button', { name: /Sunday Worship/ }));
    expect(screen.queryByTestId('library-song-holy-forever')).not.toBeInTheDocument();
    expect(screen.getByTestId('library-song-amazing-grace')).toBeInTheDocument();

    await user.click(within(sidebar).getByRole('button', { name: /All Songs/ }));
    expect(screen.getByTestId('library-song-holy-forever')).toBeInTheDocument();
  });
});

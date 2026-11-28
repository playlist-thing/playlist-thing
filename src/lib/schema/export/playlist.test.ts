import { expect, test } from 'vitest';
import { validPlaylist, validPlaylistLocal, validSong } from '../examples';
import { PlaylistExportSchema } from './playlist';

test('valid exported playlist passes validation', () => {
  expect(PlaylistExportSchema.safeParse(validPlaylist).success).toBe(true);
});

test('stored playlist with id and timestamps passes validation', () => {
  expect(PlaylistExportSchema.safeParse(validPlaylistLocal).success).toBe(true);
});

test('exported item without a start offset defaults to null', () => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { startOffsetMs, ...legacySong } = validSong;
  const legacyPlaylist = { ...validPlaylist, items: [legacySong], queue: [] };

  const result = PlaylistExportSchema.safeParse(legacyPlaylist);
  expect(result.success).toBe(true);
  expect(result.success && result.data.items[0].startOffsetMs).toBeNull();
});

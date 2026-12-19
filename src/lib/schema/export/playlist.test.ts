import { expect, test } from 'vitest';
import { validPlaylist, validPlaylistLocal, validSong } from '../examples';
import { PlaylistExportSchema } from './playlist';

test('valid exported playlist passes validation', () => {
  expect(PlaylistExportSchema.safeParse(validPlaylist).success).toBe(true);
});

test('stored playlist with id and timestamps passes validation', () => {
  expect(PlaylistExportSchema.safeParse(validPlaylistLocal).success).toBe(true);
});

test('an item id in imported data is dropped', () => {
  const legacySong = { ...validSong, id: 1 };
  const legacyPlaylist = { ...validPlaylist, items: [legacySong], queue: [] };

  const result = PlaylistExportSchema.safeParse(legacyPlaylist);
  expect(result.success).toBe(true);
  expect(result.success && 'id' in result.data.items[0]).toBe(false);
});

test('exported item without a start offset defaults to null', () => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { startOffsetMs, ...legacySong } = validSong;
  const legacyPlaylist = { ...validPlaylist, items: [legacySong], queue: [] };

  const result = PlaylistExportSchema.safeParse(legacyPlaylist);
  expect(result.success).toBe(true);
  expect(result.success && result.data.items[0].startOffsetMs).toBeNull();
});

test('exported item with a legacy seconds duration is migrated', () => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { durationMs, ...songWithoutDuration } = validSong;
  const legacySong = { ...songWithoutDuration, seconds: 240 };
  const legacyPlaylist = { ...validPlaylist, items: [legacySong], queue: [] };

  const result = PlaylistExportSchema.safeParse(legacyPlaylist);
  expect(result.success).toBe(true);
  expect(result.success && result.data.items[0].durationMs).toBe(240_000);
});

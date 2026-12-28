import { expect, test } from 'vitest';
import { validPlaylist, validPlaylistLocal, validSong } from '../examples';
import { PlaylistExportSchema } from './playlist';

function asLegacyPlaylist(playlist: typeof validPlaylist) {
  const { plannedBroadcast, ...rest } = playlist;

  return {
    ...rest,
    broadcasts:
      plannedBroadcast === null
        ? []
        : [{ start: plannedBroadcast.start, stationId: plannedBroadcast.stationId }],
    broadcastDurationMs: plannedBroadcast?.durationMs ?? 3_600_000
  };
}

test('valid exported playlist passes validation', () => {
  expect(PlaylistExportSchema.safeParse(validPlaylist).success).toBe(true);
});

test('stored playlist with id and timestamps passes validation', () => {
  expect(PlaylistExportSchema.safeParse(validPlaylistLocal).success).toBe(true);
});

test('local-only fields and relations are dropped from exported data', () => {
  const result = PlaylistExportSchema.safeParse(validPlaylistLocal);

  expect(result.success).toBe(true);
  if (!result.success) return;

  expect('id' in result.data).toBe(false);
  expect('public' in result.data).toBe(false);
  expect('showIds' in result.data).toBe(false);
  expect('djIds' in result.data).toBe(false);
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

test('new export with a null plannedBroadcast passes validation', () => {
  expect(PlaylistExportSchema.safeParse({ ...validPlaylist, plannedBroadcast: null }).success).toBe(
    true
  );
});

test('export without plannedBroadcast fails validation', () => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { plannedBroadcast, ...withoutPlannedBroadcast } = validPlaylist;
  expect(PlaylistExportSchema.safeParse(withoutPlannedBroadcast).success).toBe(false);
});

test('legacy export fails validation', () => {
  const legacyPlaylist = asLegacyPlaylist(validPlaylist);

  expect(PlaylistExportSchema.safeParse(legacyPlaylist).success).toBe(false);
  expect(PlaylistExportSchema.safeParse({ ...legacyPlaylist, broadcasts: [] }).success).toBe(false);
});

test('legacy broadcast fields are ignored when plannedBroadcast is present', () => {
  const legacyPlaylist = asLegacyPlaylist(validPlaylist);

  for (const plannedBroadcast of [validPlaylist.plannedBroadcast, null]) {
    const result = PlaylistExportSchema.safeParse({ ...legacyPlaylist, plannedBroadcast });

    expect(result.success).toBe(true);
    if (!result.success) continue;

    expect(result.data.plannedBroadcast).toEqual(plannedBroadcast);
    expect('broadcasts' in result.data).toBe(false);
    expect('broadcastDurationMs' in result.data).toBe(false);
  }
});

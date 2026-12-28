import { expect, test } from 'vitest';

import { validPlaylistLocal } from '../examples';
import { PlaylistLocalSchema } from './playlist';

test('valid local playlist passes validation', () => {
  expect(PlaylistLocalSchema.safeParse(validPlaylistLocal).success).toBe(true);
});

test('invalid UUID fails validation', () => {
  const invalidPlaylist = { ...validPlaylistLocal, id: 'not-a-uuid' };
  expect(PlaylistLocalSchema.safeParse(invalidPlaylist).success).toBe(false);
});

test('readonly defaults to false', () => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { readonly, ...playlistWithoutReadonly } = validPlaylistLocal;
  expect(PlaylistLocalSchema.parse(playlistWithoutReadonly).readonly).toBe(false);
});

test('fingerprint is required', () => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { fingerprint, ...playlistWithoutFingerprint } = validPlaylistLocal;
  expect(PlaylistLocalSchema.safeParse(playlistWithoutFingerprint).success).toBe(false);
});

test('plannedBroadcast is required but nullable', () => {
  expect(
    PlaylistLocalSchema.parse({ ...validPlaylistLocal, plannedBroadcast: null }).plannedBroadcast
  ).toBeNull();

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { plannedBroadcast, ...withoutPlannedBroadcast } = validPlaylistLocal;
  expect(PlaylistLocalSchema.safeParse(withoutPlannedBroadcast).success).toBe(false);
});

test('public is required', () => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { public: _, ...withoutPublic } = validPlaylistLocal;
  expect(PlaylistLocalSchema.safeParse(withoutPublic).success).toBe(false);
});

test('invalid showId UUID fails validation', () => {
  const invalidPlaylist = { ...validPlaylistLocal, showIds: ['not-a-uuid'] };
  expect(PlaylistLocalSchema.safeParse(invalidPlaylist).success).toBe(false);
});

test('invalid djIds UUID fails validation', () => {
  const invalidPlaylist = { ...validPlaylistLocal, djIds: ['not-a-uuid'] };
  expect(PlaylistLocalSchema.safeParse(invalidPlaylist).success).toBe(false);
});

import { expect, test } from 'vitest';

import { playlistFingerprint, relationFingerprint } from './fingerprint';
import { validPlaylist, validPlaylistLocal, validSong, validSongMetadata } from './examples';

const playlistWithPublic = { ...validPlaylist, public: validPlaylistLocal.public };

test('identical content produces the same fingerprint', async () => {
  const clone = structuredClone(playlistWithPublic);
  expect(await playlistFingerprint(playlistWithPublic)).toBe(await playlistFingerprint(clone));
});

test('local-only fields do not affect the fingerprint', async () => {
  expect(await playlistFingerprint(playlistWithPublic)).toBe(
    await playlistFingerprint(validPlaylistLocal)
  );
});

test('item ids affect the fingerprint', async () => {
  const withOtherIds = {
    ...playlistWithPublic,
    items: playlistWithPublic.items.map((item) => ({ ...item, id: crypto.randomUUID() }))
  };
  expect(await playlistFingerprint(playlistWithPublic)).not.toBe(
    await playlistFingerprint(withOtherIds)
  );
});

test('queue item ids affect the fingerprint', async () => {
  const playlist = { ...playlistWithPublic, queue: [validSong] };
  const withOtherId = { ...playlist, queue: [{ ...validSong, id: crypto.randomUUID() }] };
  expect(await playlistFingerprint(playlist)).not.toBe(await playlistFingerprint(withOtherId));
});

test('object key order does not affect the fingerprint', async () => {
  const itemA = {
    ...validSong,
    content: { ...validSongMetadata, attributes: { artist: 'a', title: 'b' } }
  };
  const itemB = {
    ...validSong,
    content: { ...validSongMetadata, attributes: { title: 'b', artist: 'a' } }
  };

  const a = { ...playlistWithPublic, items: [itemA] };
  const b = { ...playlistWithPublic, items: [itemB] };

  expect(await playlistFingerprint(a)).toBe(await playlistFingerprint(b));
});

test('relations do not affect the playlist fingerprint', async () => {
  const changed = {
    ...validPlaylistLocal,
    showIds: ['63beb14c-e453-4684-9dce-a77d9af478b8', '2dc8f259-d5a6-4390-9b47-cf82c2d8be6c'],
    djIds: []
  };

  expect(await playlistFingerprint(validPlaylistLocal)).toBe(await playlistFingerprint(changed));
});

test('relation fingerprint is order independent', async () => {
  const ids = ['63beb14c-e453-4684-9dce-a77d9af478b8', '2dc8f259-d5a6-4390-9b47-cf82c2d8be6c'];

  expect(await relationFingerprint(ids)).toBe(await relationFingerprint([...ids].reverse()));
});

test('relation fingerprint matches the expected hashes', async () => {
  expect(await relationFingerprint([])).toBe(
    '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945'
  );
  expect(await relationFingerprint(['c11e083e-773d-43fe-be2a-162310928c01'])).toBe(
    '9a5c1fa62b327daef205fa86424970006d3fdd934a0c39a45458d9ab56f9ff70'
  );
});

test('relation fingerprint changes with membership', async () => {
  const empty = await relationFingerprint([]);
  const one = await relationFingerprint(['63beb14c-e453-4684-9dce-a77d9af478b8']);
  const two = await relationFingerprint([
    '63beb14c-e453-4684-9dce-a77d9af478b8',
    '2dc8f259-d5a6-4390-9b47-cf82c2d8be6c'
  ]);

  expect(empty).not.toBe(one);
  expect(one).not.toBe(two);
});

test('plannedBroadcast presence affects the fingerprint', async () => {
  const withoutBroadcast = { ...playlistWithPublic, plannedBroadcast: null };
  expect(await playlistFingerprint(playlistWithPublic)).not.toBe(
    await playlistFingerprint(withoutBroadcast)
  );
});

test('plannedBroadcast fields affect the fingerprint', async () => {
  const plannedBroadcast = playlistWithPublic.plannedBroadcast!;
  const changedBroadcasts = [
    { ...plannedBroadcast, start: plannedBroadcast.start + 1 },
    { ...plannedBroadcast, stationId: null },
    { ...plannedBroadcast, durationMs: plannedBroadcast.durationMs + 1 }
  ];

  for (const changedBroadcast of changedBroadcasts) {
    const changed = { ...playlistWithPublic, plannedBroadcast: changedBroadcast };
    expect(await playlistFingerprint(playlistWithPublic)).not.toBe(
      await playlistFingerprint(changed)
    );
  }
});

test('changing a top-level field changes the fingerprint', async () => {
  const changed = { ...playlistWithPublic, name: 'Different Name' };
  expect(await playlistFingerprint(playlistWithPublic)).not.toBe(
    await playlistFingerprint(changed)
  );
});

test('changing the public flag changes the fingerprint', async () => {
  const changed = { ...validPlaylistLocal, public: !validPlaylistLocal.public };
  expect(await playlistFingerprint(validPlaylistLocal)).not.toBe(
    await playlistFingerprint(changed)
  );
});

test('reordering items changes the fingerprint', async () => {
  const reordered = { ...playlistWithPublic, items: [...playlistWithPublic.items].reverse() };
  expect(await playlistFingerprint(playlistWithPublic)).not.toBe(
    await playlistFingerprint(reordered)
  );
});

test('changing item content changes the fingerprint', async () => {
  const changed = {
    ...playlistWithPublic,
    items: [{ ...validSong, durationMs: validSong.durationMs + 1 }]
  };
  expect(await playlistFingerprint(playlistWithPublic)).not.toBe(
    await playlistFingerprint(changed)
  );
});

test('changing an item start offset changes the fingerprint', async () => {
  const changed = {
    ...playlistWithPublic,
    items: [{ ...validSong, startOffsetMs: 1500 }]
  };
  expect(await playlistFingerprint(playlistWithPublic)).not.toBe(
    await playlistFingerprint(changed)
  );
});

test('changing the queue changes the fingerprint', async () => {
  const changed = { ...playlistWithPublic, queue: [validSong] };
  expect(await playlistFingerprint(playlistWithPublic)).not.toBe(
    await playlistFingerprint(changed)
  );
});

test('fingerprint is a 64-character lowercase hex string', async () => {
  expect(await playlistFingerprint(playlistWithPublic)).toMatch(/^[0-9a-f]{64}$/);
});

test('fingerprint matches the example fingerprint', async () => {
  expect(await playlistFingerprint(playlistWithPublic)).toBe(validPlaylistLocal.fingerprint);
});

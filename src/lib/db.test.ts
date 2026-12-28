import { afterEach, expect, test } from 'vitest';
import 'fake-indexeddb/auto';
import { indexedDB } from 'fake-indexeddb';
import { openDB } from 'idb';

import { DATABASE_NAME, DATABASE_VERSION, openDatabase } from './db';
import { validDJ, validPlaylistLocal, validShow, validSong, validStation } from './schema/examples';
import { playlistFingerprint } from './schema/fingerprint';

function asLegacyPlaylist(playlist: typeof validPlaylistLocal) {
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

function asV1Playlist(
  playlist: typeof validPlaylistLocal,
  broadcasts: { start: number; duration?: number }[]
) {
  /* eslint-disable @typescript-eslint/no-unused-vars */
  const { plannedBroadcast, fingerprint, syncEnabled, lastSyncFingerprint, readonly, ...rest } =
    playlist;
  /* eslint-enable @typescript-eslint/no-unused-vars */

  return { ...rest, broadcasts };
}

const playlist = {
  ...validPlaylistLocal,
  showIds: [validShow.id],
  djIds: [validDJ.id]
};
const show = { ...validShow, stationIds: [validStation.id], djIds: [validDJ.id] };
const station = {
  ...validStation,
  links: [],
  djIds: [validDJ.id],
  domains: [
    {
      domain: 'example.com',
      verification: null
    }
  ]
};
const dj = validDJ;

let openedDb: Awaited<ReturnType<typeof openDatabase>> | undefined;

afterEach(async () => {
  const db = openedDb;
  db?.close();
  openedDb = undefined;

  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DATABASE_NAME);

    request.onblocked = () => {
      db?.close();
    };
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
});

async function openTestDatabase() {
  openedDb = await openDatabase();
  return openedDb;
}

test('opens the database with the expected stores and indexes', async () => {
  const db = await openTestDatabase();

  expect(db.version).toBe(DATABASE_VERSION);

  expect(Array.from(db.objectStoreNames)).toEqual(
    expect.arrayContaining(['djs', 'playlists', 'shows', 'stations'])
  );
  expect(Array.from(db.objectStoreNames)).toHaveLength(4);

  const playlists = db.transaction('playlists', 'readonly').objectStore('playlists');
  expect(Array.from(playlists.indexNames)).toEqual(
    expect.arrayContaining(['slug', 'createdAt', 'lastModifiedAt', 'showId', 'djId'])
  );
  expect(Array.from(playlists.indexNames)).toHaveLength(5);
  expect(playlists.index('showId').multiEntry).toBe(true);
  expect(playlists.index('djId').multiEntry).toBe(true);

  const shows = db.transaction('shows', 'readonly').objectStore('shows');
  expect(Array.from(shows.indexNames)).toEqual(
    expect.arrayContaining(['slug', 'stationId', 'djId'])
  );
  expect(Array.from(shows.indexNames)).toHaveLength(3);
  expect(shows.index('stationId').multiEntry).toBe(true);
  expect(shows.index('djId').multiEntry).toBe(true);

  const stations = db.transaction('stations', 'readonly').objectStore('stations');
  expect(Array.from(stations.indexNames)).toEqual(expect.arrayContaining(['slug', 'djId']));
  expect(Array.from(stations.indexNames)).toHaveLength(2);
  expect(stations.index('djId').multiEntry).toBe(true);

  const djs = db.transaction('djs', 'readonly').objectStore('djs');
  expect(Array.from(djs.indexNames)).toEqual(['slug']);
});

test('migrates v1 broadcasts through to a plannedBroadcast', async () => {
  // create a v1 database and write a playlist whose broadcasts each carry a duration
  const legacyDb = await openDB(DATABASE_NAME, 1, {
    upgrade(db) {
      db.createObjectStore('playlists', { keyPath: 'id' });
    }
  });

  const legacyDuration = 1234000;
  const legacyPlaylist = asV1Playlist(validPlaylistLocal, [
    { start: 1000, duration: legacyDuration }
  ]);

  await legacyDb.put('playlists', legacyPlaylist);
  legacyDb.close();

  // reopening with the current version triggers all chained migrations
  const db = await openTestDatabase();

  const migrated = await db.get('playlists', validPlaylistLocal.id);
  expect(migrated?.plannedBroadcast).toEqual({
    start: 1000,
    stationId: null,
    durationMs: legacyDuration
  });
  expect(migrated).not.toHaveProperty('broadcasts');
  expect(migrated).not.toHaveProperty('broadcastDurationMs');
  expect(migrated?.syncEnabled).toBe(false);
  expect(migrated?.lastSyncFingerprint).toBeNull();
  expect(migrated?.readonly).toBe(false);
});

test('chained v1 migration preserves legacy duration selection', async () => {
  const legacyDb = await openDB(DATABASE_NAME, 1, {
    upgrade(db) {
      db.createObjectStore('playlists', { keyPath: 'id' });
    }
  });

  const legacyDuration = 1234000;
  const legacyPlaylist = asV1Playlist(validPlaylistLocal, [
    { start: 1000 },
    { start: 2000, duration: legacyDuration }
  ]);
  await legacyDb.put('playlists', legacyPlaylist);
  legacyDb.close();

  const db = await openTestDatabase();
  const migrated = await db.get('playlists', validPlaylistLocal.id);

  // v2 took the first available duration, then v10 kept the first broadcast.
  expect(migrated?.plannedBroadcast).toEqual({
    start: 1000,
    stationId: null,
    durationMs: legacyDuration
  });
});

test('migrates v2 playlists with sync metadata', async () => {
  const legacyDb = await openDB(DATABASE_NAME, 2, {
    upgrade(db) {
      db.createObjectStore('playlists', { keyPath: 'id' });
    }
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { syncEnabled, lastSyncFingerprint, readonly, ...legacyPlaylist } =
    asLegacyPlaylist(validPlaylistLocal);
  await legacyDb.put('playlists', legacyPlaylist);
  legacyDb.close();

  const db = await openTestDatabase();

  const migrated = await db.get('playlists', validPlaylistLocal.id);
  expect(migrated?.syncEnabled).toBe(false);
  expect(migrated?.lastSyncFingerprint).toBeNull();
  expect(migrated?.readonly).toBe(false);
});

test('migrates v3 playlists with the readonly flag', async () => {
  const legacyDb = await openDB(DATABASE_NAME, 3, {
    upgrade(db) {
      db.createObjectStore('playlists', { keyPath: 'id' });
    }
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { readonly, ...legacyPlaylist } = asLegacyPlaylist(validPlaylistLocal);
  await legacyDb.put('playlists', legacyPlaylist);
  legacyDb.close();

  const db = await openTestDatabase();

  const migrated = await db.get('playlists', validPlaylistLocal.id);
  expect(migrated?.readonly).toBe(false);
});

test('migrates v4 playlists with item start offsets', async () => {
  const legacyDb = await openDB(DATABASE_NAME, 4, {
    upgrade(db) {
      db.createObjectStore('playlists', { keyPath: 'id' });
    }
  });

  const legacyItems = validPlaylistLocal.items.map((item) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { startOffsetMs, durationMs, ...legacyItem } = item;
    return { ...legacyItem, seconds: durationMs / 1000 };
  });
  const legacyPlaylist = {
    ...asLegacyPlaylist(validPlaylistLocal),
    items: legacyItems,
    queue: legacyItems
  };
  await legacyDb.put('playlists', legacyPlaylist);
  legacyDb.close();

  const db = await openTestDatabase();

  const migrated = await db.get('playlists', validPlaylistLocal.id);
  expect(migrated?.items.map((item) => item.startOffsetMs)).toEqual(
    validPlaylistLocal.items.map(() => null)
  );
  expect(migrated?.queue.some((item) => 'startOffsetMs' in item)).toBe(false);
});

test('migrates v5 playlists from seconds to durationMs', async () => {
  const legacyDb = await openDB(DATABASE_NAME, 5, {
    upgrade(db) {
      db.createObjectStore('playlists', { keyPath: 'id' });
    }
  });

  const legacyItems = validPlaylistLocal.items.map((item) => {
    const { durationMs, ...legacyItem } = item;
    return { ...legacyItem, seconds: durationMs / 1000 };
  });
  const legacyPlaylist = {
    ...asLegacyPlaylist(validPlaylistLocal),
    items: legacyItems,
    queue: legacyItems
  };
  await legacyDb.put('playlists', legacyPlaylist);
  legacyDb.close();

  const db = await openTestDatabase();

  const migrated = await db.get('playlists', validPlaylistLocal.id);
  expect(migrated?.items.map((item) => item.durationMs)).toEqual(
    validPlaylistLocal.items.map((item) => item.durationMs)
  );
  expect(migrated?.queue.map((item) => item.durationMs)).toEqual(
    validPlaylistLocal.items.map((item) => item.durationMs)
  );
  expect(migrated?.items.some((item) => 'seconds' in item)).toBe(false);
  expect(migrated?.queue.some((item) => 'seconds' in item)).toBe(false);
});

test('migrates v6 playlists with content fingerprints', async () => {
  const legacyDb = await openDB(DATABASE_NAME, 6, {
    upgrade(db) {
      db.createObjectStore('playlists', { keyPath: 'id' });
    }
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { fingerprint, ...legacyPlaylist } = asLegacyPlaylist(validPlaylistLocal);
  await legacyDb.put('playlists', legacyPlaylist);
  legacyDb.close();

  const db = await openTestDatabase();

  const migrated = await db.get('playlists', validPlaylistLocal.id);
  expect(migrated?.fingerprint).toBe(await playlistFingerprint(migrated!));
});

test('migrates v7 playlists to stable UUID item ids', async () => {
  const legacyDb = await openDB(DATABASE_NAME, 7, {
    upgrade(db) {
      db.createObjectStore('playlists', { keyPath: 'id' });
    }
  });

  // v7 stored per-tab numeric ids, and the same item could appear in both lists
  const legacyContent = {
    ...asLegacyPlaylist(validPlaylistLocal),
    items: validPlaylistLocal.items.map((item, index) => ({ ...item, id: index + 1 })),
    queue: [{ ...validSong, id: 100 }]
  };
  const legacyPlaylist = {
    ...legacyContent,
    fingerprint: 'stale'
  };
  await legacyDb.put('playlists', legacyPlaylist);
  legacyDb.close();

  const db = await openTestDatabase();

  const migrated = await db.get('playlists', validPlaylistLocal.id);
  const migratedIds = [...(migrated?.items ?? []), ...(migrated?.queue ?? [])].map(
    (item) => item.id
  );

  expect(migratedIds).toHaveLength(legacyPlaylist.items.length + legacyPlaylist.queue.length);
  expect(new Set(migratedIds).size).toBe(migratedIds.length);
  for (const id of migratedIds) {
    expect(typeof id).toBe('string');
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  }

  // the fingerprint is recomputed after the item ids change
  expect(migrated?.fingerprint).toBe(await playlistFingerprint(migrated!));
});

test('recomputes v8 playlist fingerprints with item ids', async () => {
  const legacyDb = await openDB(DATABASE_NAME, 8, {
    upgrade(db) {
      db.createObjectStore('playlists', { keyPath: 'id' });
    }
  });

  await legacyDb.put('playlists', {
    ...asLegacyPlaylist(validPlaylistLocal),
    fingerprint: 'stale'
  });
  legacyDb.close();

  const db = await openTestDatabase();
  const migrated = await db.get('playlists', validPlaylistLocal.id);

  expect(migrated?.fingerprint).not.toBe('stale');
  expect(migrated?.fingerprint).toBe(await playlistFingerprint(migrated!));
});

test('migrates v9 playlists to only the first plannedBroadcast', async () => {
  const legacyDb = await openDB(DATABASE_NAME, 9, {
    upgrade(db) {
      db.createObjectStore('playlists', { keyPath: 'id' });
    }
  });

  const firstBroadcast = {
    start: 2000,
    stationId: validPlaylistLocal.plannedBroadcast!.stationId
  };
  const legacyPlaylist = {
    ...asLegacyPlaylist(validPlaylistLocal),
    broadcasts: [firstBroadcast, { start: 1000, stationId: null }],
    broadcastDurationMs: 1_234_000,
    fingerprint: 'stale'
  };
  await legacyDb.put('playlists', legacyPlaylist);
  legacyDb.close();

  const db = await openTestDatabase();
  const migrated = await db.get('playlists', validPlaylistLocal.id);

  expect(migrated?.plannedBroadcast).toEqual({
    ...firstBroadcast,
    durationMs: 1_234_000
  });
  expect(migrated).not.toHaveProperty('broadcasts');
  expect(migrated).not.toHaveProperty('broadcastDurationMs');
  expect(migrated?.fingerprint).not.toBe('stale');
  expect(migrated?.fingerprint).toBe(await playlistFingerprint(migrated!));
});

test('migrates v9 playlists without broadcasts to a null plannedBroadcast', async () => {
  const legacyDb = await openDB(DATABASE_NAME, 9, {
    upgrade(db) {
      db.createObjectStore('playlists', { keyPath: 'id' });
    }
  });

  await legacyDb.put('playlists', {
    ...asLegacyPlaylist(validPlaylistLocal),
    broadcasts: [],
    fingerprint: 'stale'
  });
  legacyDb.close();

  const db = await openTestDatabase();
  const migrated = await db.get('playlists', validPlaylistLocal.id);

  expect(migrated?.plannedBroadcast).toBeNull();
  expect(migrated).not.toHaveProperty('broadcasts');
  expect(migrated).not.toHaveProperty('broadcastDurationMs');
  expect(migrated?.fingerprint).toBe(await playlistFingerprint(migrated!));
});

test('recomputes v10 playlist fingerprints without relations', async () => {
  const legacyDb = await openDB(DATABASE_NAME, 10, {
    upgrade(db) {
      db.createObjectStore('playlists', { keyPath: 'id' });
    }
  });

  await legacyDb.put('playlists', {
    ...validPlaylistLocal,
    fingerprint: 'stale'
  });
  legacyDb.close();

  const db = await openTestDatabase();
  const migrated = await db.get('playlists', validPlaylistLocal.id);

  expect(migrated?.fingerprint).not.toBe('stale');
  expect(migrated?.fingerprint).toBe(await playlistFingerprint(migrated!));
});

test('persists records and supports indexed lookups', async () => {
  const db = await openTestDatabase();

  await db.put('djs', dj);
  await db.put('stations', station);
  await db.put('shows', show);
  await db.put('playlists', playlist);

  expect(await db.get('playlists', playlist.id)).toEqual(playlist);
  expect(await db.getFromIndex('playlists', 'showId', show.id)).toEqual(playlist);
  expect(await db.getFromIndex('playlists', 'djId', dj.id)).toEqual(playlist);
  expect(await db.getFromIndex('shows', 'stationId', station.id)).toEqual(show);
  expect(await db.getFromIndex('shows', 'djId', dj.id)).toEqual(show);
  expect(await db.getFromIndex('stations', 'djId', dj.id)).toEqual(station);
  expect(await db.getFromIndex('djs', 'slug', dj.slug)).toEqual(dj);
});

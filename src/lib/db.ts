import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';

import type { PlaylistLocal } from '#lib/schema/local/playlist.js';
import type { Show } from '#lib/schema/show.js';
import type { Station } from '#lib/schema/station.js';
import type { DJ } from '#lib/schema/dj.js';
import { defaultBroadcastDurationMs } from '#lib/schema/playlist.js';
import { playlistFingerprint } from '#lib/schema/fingerprint.js';

interface DBv1 extends DBSchema {
  playlists: {
    key: string;
    value: PlaylistLocal;
    indexes: {
      slug: string;
      createdAt: number;
      lastModifiedAt: number;
      showId: string;
      djId: string;
    };
  };
  shows: {
    key: string;
    value: Show;
    indexes: {
      slug: string;
      stationId: string;
      djId: string;
    };
  };
  stations: {
    key: string;
    value: Station;
    indexes: {
      slug: string;
      djId: string;
    };
  };
  djs: {
    key: string;
    value: DJ;
    indexes: {
      slug: string;
    };
  };
}

export const DATABASE_NAME = 'playlist-thing';
export const DATABASE_VERSION = 11;

// Hashing is async, so fingerprints cannot be written from within the upgrade
// transaction (the transaction would commit while waiting). Backfill them once
// the database has been upgraded.
async function backfillPlaylistFingerprints(db: IDBPDatabase<DBv1>) {
  const playlists = await db.getAll('playlists');

  const fingerprinted = await Promise.all(
    playlists.map(async (playlist) => ({
      ...playlist,
      fingerprint: await playlistFingerprint(playlist)
    }))
  );

  const transaction = db.transaction('playlists', 'readwrite');

  await Promise.all(fingerprinted.map((playlist) => transaction.store.put(playlist)));

  await transaction.done;
}

export async function openDatabase() {
  let needsFingerprintBackfill = false;

  const db = await openDB<DBv1>(DATABASE_NAME, DATABASE_VERSION, {
    async upgrade(db, oldVersion, _newVersion, transaction) {
      if (oldVersion < 1) {
        const playlists = db.createObjectStore('playlists', {
          keyPath: 'id'
        });
        playlists.createIndex('slug', 'slug', { unique: false });
        playlists.createIndex('createdAt', 'createdAt', { unique: false });
        playlists.createIndex('lastModifiedAt', 'lastModifiedAt', { unique: false });
        playlists.createIndex('showId', 'showIds', { unique: false, multiEntry: true });
        playlists.createIndex('djId', 'djIds', { unique: false, multiEntry: true });

        const shows = db.createObjectStore('shows', {
          keyPath: 'id'
        });
        shows.createIndex('slug', 'slug', { unique: false });
        shows.createIndex('stationId', 'stationIds', { unique: false, multiEntry: true });
        shows.createIndex('djId', 'djIds', { unique: false, multiEntry: true });

        const stations = db.createObjectStore('stations', {
          keyPath: 'id'
        });
        stations.createIndex('slug', 'slug', { unique: false });
        stations.createIndex('djId', 'djIds', { unique: false, multiEntry: true });

        const djs = db.createObjectStore('djs', {
          keyPath: 'id'
        });
        djs.createIndex('slug', 'slug', { unique: false });
      }

      if (oldVersion < 2) {
        // broadcast duration moved from each broadcast to the playlist
        // (playlist.broadcastDurationMs); backfill existing playlists.
        const playlists = transaction.objectStore('playlists');
        let cursor = await playlists.openCursor();

        while (cursor) {
          const playlist = cursor.value as unknown as Omit<PlaylistLocal, 'plannedBroadcast'> & {
            broadcasts?: { start: number; duration?: number }[];
            broadcastDurationMs?: number;
          };

          if (playlist.broadcastDurationMs === undefined) {
            // broadcasts used to carry their own duration
            const legacyBroadcasts = playlist.broadcasts;

            // take the duration from the first broadcast that has one
            const legacyDuration = legacyBroadcasts?.find(
              (broadcast) => broadcast.duration !== undefined
            )?.duration;

            await cursor.update({
              ...playlist,
              broadcasts: legacyBroadcasts?.map(({ start }) => ({ start, stationId: null })) ?? [],
              broadcastDurationMs: legacyDuration ?? defaultBroadcastDurationMs
            } as unknown as PlaylistLocal);
          }

          cursor = await cursor.continue();
        }
      }

      if (oldVersion < 3) {
        // Add local sync metadata to existing playlists.
        const playlists = transaction.objectStore('playlists');
        let cursor = await playlists.openCursor();

        while (cursor) {
          const playlist = cursor.value;

          await cursor.update({
            ...playlist,
            syncEnabled: playlist.syncEnabled ?? false,
            lastSyncFingerprint: playlist.lastSyncFingerprint ?? null
          });

          cursor = await cursor.continue();
        }
      }

      if (oldVersion < 4) {
        // Add the readonly flag to existing playlists.
        const playlists = transaction.objectStore('playlists');
        let cursor = await playlists.openCursor();

        while (cursor) {
          const playlist = cursor.value;

          await cursor.update({
            ...playlist,
            readonly: playlist.readonly ?? false
          });

          cursor = await cursor.continue();
        }
      }

      if (oldVersion < 5) {
        // Add the playback start offset to existing playlist items, but not
        // to queued items.
        const playlists = transaction.objectStore('playlists');
        let cursor = await playlists.openCursor();

        while (cursor) {
          const playlist = cursor.value;

          await cursor.update({
            ...playlist,
            items: playlist.items.map((item) => ({
              ...item,
              startOffsetMs: item.startOffsetMs ?? null
            }))
          });

          cursor = await cursor.continue();
        }
      }

      if (oldVersion < 6) {
        // Item durations moved from whole seconds to milliseconds.
        const playlists = transaction.objectStore('playlists');
        let cursor = await playlists.openCursor();

        while (cursor) {
          const playlist = cursor.value;

          const migrateItems = <T extends { durationMs?: number; seconds?: number }>(items: T[]) =>
            items.map((item) => {
              const migrated = {
                ...item,
                durationMs: item.durationMs ?? (item.seconds ?? 0) * 1000
              };

              delete (migrated as { seconds?: number }).seconds;

              return migrated;
            });

          await cursor.update({
            ...playlist,
            items: migrateItems(playlist.items),
            queue: migrateItems(playlist.queue)
          });

          cursor = await cursor.continue();
        }
      }

      if (oldVersion < 7) {
        // Playlists now carry a fingerprint of their syncable content. It is
        // computed after the upgrade, see backfillPlaylistFingerprints.
        needsFingerprintBackfill = true;
      }

      if (oldVersion < 8) {
        // Playlist item ids used to be per-tab numbers assigned on load. They
        // are now stable, globally unique UUIDs that are part of the document,
        // so persisted items need one.
        const playlists = transaction.objectStore('playlists');
        let cursor = await playlists.openCursor();

        while (cursor) {
          const playlist = cursor.value;

          const withFreshItemIds = (items: PlaylistLocal['items']) =>
            items.map((item) => ({ ...item, id: crypto.randomUUID() }));

          await cursor.update({
            ...playlist,
            items: withFreshItemIds(playlist.items),
            queue: withFreshItemIds(playlist.queue)
          });

          cursor = await cursor.continue();
        }
      }

      if (oldVersion < 9) {
        // Content fingerprints now include item ids, so existing fingerprints
        // must be recomputed after any item id migration above.
        needsFingerprintBackfill = true;
      }

      if (oldVersion < 10) {
        // Keep only the first broadcast and move the shared duration into it.
        const playlists = transaction.objectStore('playlists');
        let cursor = await playlists.openCursor();

        while (cursor) {
          const playlist = cursor.value as unknown as Omit<PlaylistLocal, 'plannedBroadcast'> & {
            broadcasts: { start: number; stationId: string | null }[];
            broadcastDurationMs: number;
          };
          const { broadcasts, broadcastDurationMs, ...rest } = playlist;
          const firstBroadcast = broadcasts[0];

          await cursor.update({
            ...rest,
            plannedBroadcast: firstBroadcast
              ? {
                  start: firstBroadcast.start,
                  stationId: firstBroadcast.stationId,
                  durationMs: broadcastDurationMs
                }
              : null
          });

          cursor = await cursor.continue();
        }

        // The syncable content shape changed, so every fingerprint is stale.
        needsFingerprintBackfill = true;
      }

      if (oldVersion < 11) {
        // Show and DJ relations no longer contribute to the playlist
        // fingerprint, so existing fingerprints must be recomputed.
        needsFingerprintBackfill = true;
      }
    }
  });

  if (needsFingerprintBackfill) {
    await backfillPlaylistFingerprints(db);
  }

  return db;
}

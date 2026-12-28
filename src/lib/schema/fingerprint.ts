import type { Playlist } from './playlist';

function compareStrings(a: string, b: string) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Stable JSON: object keys are sorted recursively so that logically identical
 * objects produce identical output regardless of key insertion order (e.g.
 * the `attributes` record of song metadata). Array order is preserved.
 */
function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};

    for (const [key, entry] of Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      compareStrings(a, b)
    )) {
      result[key] = canonicalize(entry);
    }

    return result;
  }

  return value;
}

type FingerprintablePlaylist = Playlist & { public: boolean };

function normalize(playlist: FingerprintablePlaylist) {
  return {
    name: playlist.name,
    slug: playlist.slug,
    description: playlist.description,
    public: playlist.public,

    plannedBroadcast:
      playlist.plannedBroadcast === null
        ? null
        : {
            start: playlist.plannedBroadcast.start,
            stationId: playlist.plannedBroadcast.stationId,
            durationMs: playlist.plannedBroadcast.durationMs
          },

    items: playlist.items,
    queue: playlist.queue
  };
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);

  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * A deterministic SHA-256 fingerprint of a playlist's syncable content.
 *
 * Local and remote can compute this over their own copy and compare the
 * results to check whether they are in sync. It is a pure function of the
 * content: the public flag is included, while other local-only fields are
 * excluded, as are the show and DJ relation sets (use
 * {@link relationFingerprint} for those).
 */
export async function playlistFingerprint(playlist: FingerprintablePlaylist): Promise<string> {
  return sha256Hex(JSON.stringify(canonicalize(normalize(playlist))));
}

/**
 * A deterministic SHA-256 fingerprint of a playlist relation set (shows or
 * DJs). The set is unordered, so ids are sorted before hashing the canonical
 * JSON array of UUID strings.
 */
export async function relationFingerprint(ids: string[]): Promise<string> {
  return sha256Hex(JSON.stringify(canonicalize([...ids].sort(compareStrings))));
}

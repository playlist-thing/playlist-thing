import { z } from 'zod';

const BasePlaylistItemSchema = z.object({
  // Globally unique and stable across reloads, tabs and clients
  id: z.uuid(),
  durationMs: z.number(),
  internalNotes: z.string(),
  publicNotes: z.string(),

  // playback start offset within the item, in milliseconds; only meaningful
  // for items in a playlist's `items`, not its `queue`
  startOffsetMs: z.number().nullable().default(null)
});

export const SongMetadataSchema = z.object({
  artist: z.string(),
  title: z.string(),
  album: z.string(),
  released: z.string(),
  label: z.string(),

  attributes: z.record(z.string(), z.string())
});

export type SongMetadata = z.infer<typeof SongMetadataSchema>;

export const SongSchema = z.object({
  ...BasePlaylistItemSchema.shape,
  tag: z.literal('Song'),
  content: SongMetadataSchema
});

export const AirBreakSchema = z.object({
  ...BasePlaylistItemSchema.shape,
  tag: z.literal('AirBreak')
});

export const AirBreakWithBackgroundMusicSchema = z.object({
  ...BasePlaylistItemSchema.shape,
  tag: z.literal('AirBreakWithBackgroundMusic'),
  content: SongMetadataSchema
});

export const PlaylistItemSchema = z.discriminatedUnion('tag', [
  SongSchema,
  AirBreakSchema,
  AirBreakWithBackgroundMusicSchema
]);

export type PlaylistItem = z.infer<typeof PlaylistItemSchema>;

export type SongDetails = {
  durationMs: number;
  content: SongMetadata;
};

export type SongWithDetails = Extract<PlaylistItem, { content: SongMetadata }>;

export function applySongDetails(item: SongWithDetails, details: SongDetails) {
  item.durationMs = details.durationMs;
  item.content = details.content;
}

export const emptySongMetadata: SongMetadata = {
  artist: '',
  title: '',
  album: '',
  released: '',
  label: '',

  attributes: {}
};

// The nil UUID. crypto.randomUUID() never produces it
export const unassignedItemId = '00000000-0000-0000-0000-000000000000';

export const emptySong: PlaylistItem = {
  // Replaced with a fresh UUID on insertion
  id: unassignedItemId,
  durationMs: 0,
  internalNotes: '',
  publicNotes: '',
  startOffsetMs: null,

  tag: 'Song',
  content: emptySongMetadata
};

export const emptyAirBreak: PlaylistItem = {
  // Replaced with a fresh UUID on insertion
  id: unassignedItemId,
  durationMs: 90_000,
  internalNotes: '',
  publicNotes: '',
  startOffsetMs: null,

  tag: 'AirBreak'
};

export const BroadcastSchema = z.object({
  // milliseconds since unix epoch (i.e. Date.getTime())
  start: z.number(),

  // the station this broadcast airs on
  stationId: z.uuid().nullable()
});

export type Broadcast = z.infer<typeof BroadcastSchema>;

export function currentlyBroadcasting(
  broadcast: Broadcast,
  broadcastDurationMs: number,
  now = Date.now()
) {
  const broadcastEnd = broadcast.start + broadcastDurationMs;
  return broadcast.start <= now && now < broadcastEnd;
}

// Default broadcast duration in milliseconds.
export const defaultBroadcastDurationMs = 3600 * 1000;

export const PlaylistSchema = z.object({
  name: z.string(),
  slug: z.string(),
  description: z.string(),
  public: z.boolean(),
  broadcasts: z.array(BroadcastSchema),

  // milliseconds, shared by all broadcasts
  broadcastDurationMs: z.number(),

  items: z.array(PlaylistItemSchema),
  queue: z.array(PlaylistItemSchema),

  // M:N relationship
  //
  // usually just one show, except when this playlist is a collaboration between multiple shows
  showIds: z.array(z.uuid()),

  // M:N relationship
  djIds: z.array(z.uuid())
});

export type Playlist = z.infer<typeof PlaylistSchema>;

// A file matches the title when its filename contains the song title
// (case-insensitive). Missing file or title can't be compared, so it
// trivially matches and no warning is shown.
export function fileMatchesTitle(item: PlaylistItem): boolean {
  if (item.tag !== 'Song' && item.tag !== 'AirBreakWithBackgroundMusic') {
    return true;
  }

  const file = item.content.attributes['file'];
  if (!file) {
    return true;
  }

  const title = item.content.title.trim();
  if (!title) {
    return true;
  }

  return file.trim().toLowerCase().includes(title.toLowerCase());
}

export const emptyPlaylist: Playlist = {
  name: '',
  slug: '',
  description: '',
  public: false,
  broadcasts: [],
  broadcastDurationMs: defaultBroadcastDurationMs,

  items: [],
  queue: [],

  showIds: [],
  djIds: []
};

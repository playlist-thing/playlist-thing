import { z } from 'zod';

import {
  AirBreakSchema,
  AirBreakWithBackgroundMusicSchema,
  PlaylistSchema,
  SongSchema
} from '../playlist';

const PlaylistItemExportObjectSchema = z.discriminatedUnion('tag', [
  SongSchema.partial({ id: true }),
  AirBreakSchema.partial({ id: true }),
  AirBreakWithBackgroundMusicSchema.partial({ id: true })
]);

// TODO remove 2027-11 (one year after migration)
export const PlaylistItemExportSchema = z.preprocess((value) => {
  if (
    value !== null &&
    typeof value === 'object' &&
    !('durationMs' in value) &&
    'seconds' in value
  ) {
    const { seconds, ...item } = value as { seconds: number };
    return { ...item, durationMs: seconds * 1000 };
  }

  return value;
}, PlaylistItemExportObjectSchema);

export type PlaylistItemExport = z.infer<typeof PlaylistItemExportSchema>;

export const PlaylistExportSchema = z.object({
  ...PlaylistSchema.shape,

  items: z.array(PlaylistItemExportSchema),
  queue: z.array(PlaylistItemExportSchema)
});

export type PlaylistExport = z.infer<typeof PlaylistExportSchema>;

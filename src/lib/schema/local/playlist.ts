import { z } from 'zod';

import { PlaylistSchema } from '../playlist';

export const PlaylistLocalSchema = z.object({
  ...PlaylistSchema.shape,

  id: z.uuid(),

  createdAt: z.number(),
  lastModifiedAt: z.number(),

  syncEnabled: z.boolean().default(false),

  // SHA-256 fingerprint of the syncable content at the time it was last saved
  fingerprint: z.string(),

  // null == never synced
  lastSyncFingerprint: z.string().nullable().default(null),

  readonly: z.boolean().default(false)
});

export type PlaylistLocal = z.infer<typeof PlaylistLocalSchema>;

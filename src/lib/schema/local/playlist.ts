import { z } from 'zod';

import { PlaylistSchema } from '../playlist';

export const PlaylistLocalSchema = z.object({
  ...PlaylistSchema.shape,

  id: z.uuid(),

  public: z.boolean(),

  createdAt: z.number(),
  lastModifiedAt: z.number(),

  syncEnabled: z.boolean().default(false),

  // SHA-256 fingerprint of the syncable content at the time it was last saved
  fingerprint: z.string(),

  // null == never synced
  lastSyncFingerprint: z.string().nullable().default(null),

  readonly: z.boolean().default(false),

  // M:N relationship
  //
  // usually just one show, except when this playlist is a collaboration between multiple shows
  showIds: z.array(z.uuid()),

  // M:N relationship
  djIds: z.array(z.uuid())
});

export type PlaylistLocal = z.infer<typeof PlaylistLocalSchema>;

import type { RouteIdWithSearchOrHash } from '$app/types';
import { z } from 'zod';

/** URL parameter of the playlist in the primary (`active`) or secondary (`open`) panel. */
export type PlaylistParam = 'active' | 'open';

/** A route ID with a query, suitable for resolve(). */
export type PlaylistPath = RouteIdWithSearchOrHash;

// Null represents an absent parameter. An empty string is significant for
// `open`, where it shows the secondary panel's playlist picker.
export const playlistSearchParamsSchema = z.object({
  active: z.string().nullable().default(null),
  open: z.string().nullable().default(null)
});

export type PlaylistUrlValues = z.infer<typeof playlistSearchParamsSchema>;

export function playlistPath(
  param: PlaylistParam,
  playlistId: string,
  currentParams: URLSearchParams,
  hash = ''
): PlaylistPath {
  const searchParams = new URLSearchParams(currentParams);
  searchParams.set(param, playlistId);

  const search = searchParams.toString();
  return `/editor${search ? `?${search}` : ''}${hash}` as PlaylistPath;
}

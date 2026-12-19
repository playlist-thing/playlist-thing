import { MediaQuery } from 'svelte/reactivity';
import type { PlaylistItem } from '#lib/schema/playlist.js';
import type { PlaylistItemExport } from '#lib/schema/export/playlist.js';

/**
 * Storage of temporary state (not lasting beyond this browser tab/window)
 */

/**
 * The id of an item currently being dragged from a read-only list. Editable
 * lists use this to give the copied item a fresh id when it is dropped.
 */
export const readonlyDrag = {
  sourceItemId: null as string | null
};

/** medium-sized display active */
export const displaySizeMedium = new MediaQuery('min-width: 768px', false);

/** active modals */
export const modals = $state({
  showURLInvalidModal: false,
  showSpotifyConnectModal: false,
  showAddFileErrorModal: false,
  showOpenPlaylistErrorModal: false
});

/**
 * Give imported, duplicated or copied items a new globally unique id. Only use
 * this for new items: moving an item between lists must keep its identity.
 */
export function withFreshIds(items: PlaylistItemExport[]) {
  const result: PlaylistItem[] = [];

  for (const item of items) {
    result.push({ ...item, id: crypto.randomUUID() });
  }

  return result;
}

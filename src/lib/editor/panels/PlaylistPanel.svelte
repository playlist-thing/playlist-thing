<script lang="ts">
  import { onMount, onDestroy, tick } from 'svelte';
  import { browser } from '$app/env';
  import { SHADOW_ITEM_MARKER_PROPERTY_NAME } from 'svelte-dnd-action';
  import { Debounced, watch } from 'runed';

  import BroadcastsControls from './playlist/BroadcastsControls.svelte';
  import List from './playlist/List.svelte';
  import ControlsTop from './playlist/ControlsTop.svelte';
  import Options from './playlist/Options.svelte';
  import AddItemControls from './playlist/AddItemControls.svelte';

  import type { Playlist, PlaylistItem, Broadcast } from '#lib/schema/playlist.js';
  import type { PlaylistLocal } from '#lib/schema/local/playlist.js';
  import {
    emptySong,
    emptyAirBreak,
    applySongDetails,
    defaultBroadcastDurationMs,
    emptySongMetadata
  } from '#lib/schema/playlist.js';
  import type { SongDetails, SongWithDetails } from '#lib/schema/playlist.js';
  import {
    PlaylistExportSchema,
    PlaylistItemExportSchema,
    type PlaylistItemExport
  } from '#lib/schema/export/playlist.js';
  import { playlistFingerprint } from '#lib/schema/fingerprint.js';
  import { spotifyTrackIdFromUrl, fetchSpotifyMetadata } from '#lib/editor/external/spotify.js';
  import { spotifyToken } from '#lib/auth/spotify.js';
  import { fetchFileMetadata } from '#lib/editor/external/file.js';
  import { withFreshIds, modals } from '#lib/editor/state.svelte.js';
  import { exportNotes, exportJson } from '#lib/editor/export.js';
  import { airBreakDurationSeconds } from '#lib/editor/settings.js';
  import { openDatabase } from '#lib/db.js';

  interface Props {
    playlistId: string | null;
  }

  let { playlistId = $bindable() }: Props = $props();

  let name = $state('');
  let slug = $state('');
  let description = $state('');
  let isPublic = $state(false);
  let broadcasts: Broadcast[] = $state([]);
  let broadcastDurationMs = $state(defaultBroadcastDurationMs);
  let createdAt = $state(0);
  let lastModifiedAt = $state(0);
  let syncEnabled = $state(false);
  let lastSyncFingerprint = $state<string | null>(null);

  let items: PlaylistItem[] = $state([]);
  let queue: PlaylistItem[] = $state([]);

  let showIds: string[] = $state([]);
  let djIds: string[] = $state([]);

  let loaded = false;
  let showOptions = $state(false);
  let readonly = $state(false);

  let playlistContainer: HTMLElement | undefined = $state();

  function snapshot() {
    const playlistSnapshot: Playlist = {
      name: $state.snapshot(name),
      slug: $state.snapshot(slug),
      description: $state.snapshot(description),
      public: $state.snapshot(isPublic),
      broadcasts: $state.snapshot(broadcasts),
      broadcastDurationMs: $state.snapshot(broadcastDurationMs),

      items: $state.snapshot(items),
      queue: $state.snapshot(queue),

      showIds: $state.snapshot(showIds),
      djIds: $state.snapshot(djIds)
    };

    return playlistSnapshot;
  }

  const debouncedSnapshot = new Debounced(
    () => ({ ...snapshot(), readonly: $state.snapshot(readonly) }),
    1000
  );

  watch(
    () => debouncedSnapshot.current,
    (playlistSnapshot) => {
      // don't save when playlist is not loaded from db
      if (!loaded) {
        return;
      }

      // don't save when currently in a drag and drop operation
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (playlistSnapshot.items.some((item) => (item as any)[SHADOW_ITEM_MARKER_PROPERTY_NAME]))
        return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (playlistSnapshot.queue.some((item) => (item as any)[SHADOW_ITEM_MARKER_PROPERTY_NAME]))
        return;

      lastModifiedAt = Date.now();

      saveLocal({
        ...$state.snapshot(playlistSnapshot),
        id: playlistId!,
        createdAt: $state.snapshot(createdAt),
        lastModifiedAt: $state.snapshot(lastModifiedAt),
        syncEnabled: $state.snapshot(syncEnabled),
        lastSyncFingerprint: $state.snapshot(lastSyncFingerprint),
        readonly: $state.snapshot(playlistSnapshot.readonly)
      });
    }
  );

  onMount(async () => {
    await loadLocal();
  });
  onDestroy(async () => {
    if (!browser) return;

    await debouncedSnapshot.updateImmediately();
  });

  async function saveLocal(playlist: Omit<PlaylistLocal, 'fingerprint'>) {
    const db = await openDatabase();

    const {
      id,
      createdAt,
      lastModifiedAt,
      syncEnabled,
      lastSyncFingerprint,
      readonly,
      ...playlistContent
    } = playlist;

    await db.put('playlists', {
      ...playlistContent,
      id,
      createdAt,
      lastModifiedAt,
      syncEnabled,
      lastSyncFingerprint,
      readonly,
      fingerprint: await playlistFingerprint(playlistContent)
    });
  }

  async function loadLocal() {
    const db = await openDatabase();

    const playlist = await db.get('playlists', playlistId!);

    if (playlist === undefined) {
      console.error(`playlist with ${playlistId} does not exist`);
      playlistId = null;
      return;
    }

    ({
      name,
      slug,
      description,
      public: isPublic,
      broadcasts,
      broadcastDurationMs,
      createdAt,
      lastModifiedAt,
      syncEnabled,
      lastSyncFingerprint,
      readonly,

      showIds,
      djIds
    } = playlist);

    items = withFreshIds(playlist.items);
    queue = withFreshIds(playlist.queue);

    // Wait for debouncedSnapshot to receive change and then cancel
    // so that the playlist just loaded does not get saved without
    // changes. Any further changes will then be registered.
    await debouncedSnapshot.updateImmediately();
    debouncedSnapshot.cancel();

    loaded = true;
  }

  async function closePlaylist() {
    await debouncedSnapshot.updateImmediately();
    playlistId = null;
  }

  async function deletePlaylist() {
    const db = await openDatabase();

    await db.delete('playlists', playlistId!);

    playlistId = null;
  }

  async function addItemsToQueue(newItems: PlaylistItemExport[]) {
    const added = withFreshIds(newItems);
    queue.push(...added);

    await tick();
    playlistContainer!.scrollTo(0, playlistContainer!.scrollHeight);

    // return the proxied items that live in the queue, so later in-place
    // mutations (e.g. filling in metadata) trigger reactivity
    return queue.slice(-added.length) as PlaylistItem[];
  }

  async function fillFromProvider(
    item: SongWithDetails,
    provider: () => Promise<SongDetails>,
    onError?: () => void
  ) {
    try {
      applySongDetails(item, await provider());
    } catch (e) {
      console.error(e);
      onError?.();
    }
  }

  async function addEmpty() {
    await addItemsToQueue([emptySong]);
  }

  async function addAirBreak() {
    const airBreak = { ...emptyAirBreak, durationMs: $airBreakDurationSeconds * 1000 };
    await addItemsToQueue([airBreak]);
  }

  async function addSpotifyTrack(spotifyTrackId: string) {
    if (!$spotifyToken) {
      modals.showSpotifyConnectModal = true;
      return;
    }

    const song = {
      ...emptySong,
      content: { ...emptySongMetadata, attributes: { 'spotify.com': spotifyTrackId } }
    };

    const [track] = await addItemsToQueue([song]);
    await fillFromProvider(track as SongWithDetails, () => fetchSpotifyMetadata(spotifyTrackId));
  }

  async function addSongFile(file: File) {
    const song = {
      ...emptySong,
      content: { ...emptySongMetadata, title: file.name, attributes: { file: file.name } }
    };

    const [track] = await addItemsToQueue([song]);
    await fillFromProvider(
      track as SongWithDetails,
      () => fetchFileMetadata(file),
      () => {
        queue = queue.filter((queuedItem) => queuedItem.id !== track.id);
        modals.showAddFileErrorModal = true;
      }
    );
  }

  async function addPlaylistFile(file: File) {
    const json = await file.text();
    let parsed;

    try {
      parsed = JSON.parse(json);
    } catch (e) {
      modals.showAddFileErrorModal = true;
      console.error(e);
      return;
    }

    const result = PlaylistExportSchema.safeParse(parsed);
    if (!result.success) {
      modals.showAddFileErrorModal = true;
      console.error(result.error);
      return;
    }

    const playlist = result.data;
    await addItemsToQueue(playlist.items);
    await addItemsToQueue(playlist.queue);
  }

  async function addFile(file: File) {
    if (file.name.endsWith('.json')) {
      await addPlaylistFile(file);
    } else {
      await addSongFile(file);
    }
  }

  async function addUrl(url: string) {
    const spotifyTrackId = spotifyTrackIdFromUrl(url);
    if (spotifyTrackId) {
      await addSpotifyTrack(spotifyTrackId);
      return;
    }

    throw new Error('URL not recognized');
  }

  function dragoverHandler(ev: DragEvent) {
    ev.preventDefault();

    if (readonly) return;

    ev.dataTransfer!.dropEffect = 'copy';
  }

  async function dropHandler(ev: DragEvent) {
    ev.preventDefault();

    if (readonly) return;

    const dataTransferItems = ev.dataTransfer!.items;
    if (dataTransferItems) {
      for (const item of dataTransferItems) {
        if (item.kind === 'file') {
          const file = item.getAsFile()!;
          await addFile(file);
        } else if (item.kind === 'string') {
          if (item.type === 'text/plain') {
            // when dragging from spotify, multiple lines in
            // text/plain gets mangled into one single line in
            // text/uri-list
            item.getAsString(async (lines) => {
              const split = lines.split('\n');
              for (const line of split) {
                try {
                  await addUrl(line);
                } catch (e) {
                  modals.showURLInvalidModal = true;
                  console.error(e);
                }
              }
            });
          } else if (item.type === 'application/x.playlist-json') {
            item.getAsString((json) => {
              let parsed;
              try {
                parsed = JSON.parse(json);
              } catch (e) {
                modals.showAddFileErrorModal = true;
                console.error(e);
                return;
              }

              const result = PlaylistItemExportSchema.array().safeParse(parsed);
              if (!result.success) {
                modals.showAddFileErrorModal = true;
                console.error(result.error);
                return;
              }

              addItemsToQueue(result.data);
            });
          }
        }
      }
    }
  }
</script>

<div class="outer-container">
  <div class="inner-container">
    <ControlsTop bind:name bind:showOptions bind:readonly {closePlaylist} />

    {#if showOptions}
      <Options
        bind:name
        bind:description
        bind:isPublic
        {readonly}
        {deletePlaylist}
        download={() => exportJson(snapshot())}
        exportNotes={() => exportNotes(snapshot())}
        close={() => (showOptions = false)}
      />
    {:else}
      <div bind:this={playlistContainer} class="playlist-container">
        <BroadcastsControls bind:broadcasts bind:broadcastDurationMs {readonly} />

        <List name="Playlist" bind:items {readonly} />

        <div role="list" ondragover={dragoverHandler} ondrop={dropHandler}>
          <List name="Queue" bind:items={queue} {readonly} />

          <AddItemControls {readonly} {addEmpty} {addAirBreak} {addUrl} {addFile} />
        </div>
      </div>

      <div class="controls-bottom"></div>
    {/if}
  </div>
</div>

<style>
  .outer-container {
    max-width: 800px;
  }

  .playlist-container {
    display: flex;
    flex-direction: column;
    flex: 1;

    overflow: auto;
    position: relative;
  }

  .controls-bottom {
    display: flex;
    flex-direction: column;
  }
</style>

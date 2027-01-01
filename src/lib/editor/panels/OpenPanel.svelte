<script lang="ts">
  import { resolve } from '$app/paths';
  import { openDatabase } from '#lib/db.js';
  import { emptyPlaylist, type Playlist } from '#lib/schema/playlist.js';
  import type { PlaylistLocal } from '#lib/schema/local/playlist.js';
  import { playlistFingerprint } from '#lib/schema/fingerprint.js';
  import { PlaylistExportSchema } from '#lib/schema/export/playlist.js';
  import { onMount } from 'svelte';
  import { modals, withFreshIds } from '../state.svelte.js';
  import type { PlaylistPath } from '#lib/editor/playlistsUrl.js';
  import PlaylistListItem from './open/PlaylistListItem.svelte';
  import ConfirmDeleteModal from '#lib/editor/modals/ConfirmDeleteModal.svelte';

  interface Props {
    openPlaylist: (playlistId: string) => void;
    playlistPath: (playlistId: string) => PlaylistPath;
    currentlyOpenPlaylistIds: (string | null | undefined)[];
    showMyPlaylistsLink?: boolean;
    maxPlaylists?: number;
  }

  let {
    openPlaylist,
    playlistPath,
    currentlyOpenPlaylistIds,
    showMyPlaylistsLink = false,
    maxPlaylists
  }: Props = $props();

  let localPlaylists: Promise<PlaylistLocal[]> = $state(new Promise(() => {}));

  let pendingDeleteId: string | null = $state(null);
  let showConfirmDeleteModal = $state(false);

  let componentId = $props.id();

  function fileChangeHandler(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];

    // Allow selecting the same file again after an error.
    input.value = '';

    if (file) {
      void openPlaylistFile(file);
    }
  }

  async function loadLocalPlaylists() {
    const db = await openDatabase();
    const index = db.transaction('playlists').store.index('lastModifiedAt');

    const result = [];
    for await (const item of index.iterate(null, 'prev')) {
      result.push(item.value);
    }
    return result;
  }

  onMount(() => {
    localPlaylists = loadLocalPlaylists();
  });

  async function openNewPlaylist() {
    const db = await openDatabase();

    const newPlaylistId = crypto.randomUUID();
    const now = Date.now();
    const newPlaylist = {
      ...emptyPlaylist,
      public: false
    };

    await db.add('playlists', {
      ...newPlaylist,
      id: newPlaylistId,
      createdAt: now,
      lastModifiedAt: now,
      syncEnabled: false,
      fingerprint: await playlistFingerprint(newPlaylist),
      lastSyncFingerprint: null,
      readonly: false,
      showIds: [],
      djIds: []
    });

    openPlaylist(newPlaylistId);
  }

  async function openPlaylistFile(file: File) {
    const db = await openDatabase();

    const newPlaylistId = crypto.randomUUID();
    const json = await file.text();

    let parsed;

    try {
      parsed = JSON.parse(json);
    } catch (e) {
      modals.showOpenPlaylistErrorModal = true;
      console.error(e);
      return;
    }

    const result = PlaylistExportSchema.safeParse(parsed);
    if (!result.success) {
      modals.showOpenPlaylistErrorModal = true;
      console.error(result.error);
      return;
    }

    const exportedPlaylist = result.data;

    const now = Date.now();
    const importedPlaylist: Playlist & { public: boolean } = {
      ...exportedPlaylist,
      public: false,
      items: withFreshIds(exportedPlaylist.items),
      queue: withFreshIds(exportedPlaylist.queue)
    };

    await db.add('playlists', {
      ...importedPlaylist,
      id: newPlaylistId,
      createdAt: now,
      lastModifiedAt: now,
      syncEnabled: false,
      fingerprint: await playlistFingerprint(importedPlaylist),
      lastSyncFingerprint: null,
      readonly: false,
      showIds: [],
      djIds: []
    });

    openPlaylist(newPlaylistId);
  }

  async function duplicatePlaylist(id: string) {
    const db = await openDatabase();

    const newPlaylistId = crypto.randomUUID();

    const tx = db.transaction('playlists', 'readwrite');

    const playlist = await tx.store.get(id);
    if (!playlist) {
      console.error(`playlist ${id} does not exist anymore`);
      return;
    }

    const newPlaylist = {
      ...playlist,
      id: newPlaylistId,
      name: `${playlist.name} copy`,
      syncEnabled: false,
      lastSyncFingerprint: null
    };
    await tx.store.add(newPlaylist);

    await tx.done;

    localPlaylists = Promise.resolve([newPlaylist, ...(await localPlaylists)]);
  }

  async function deletePlaylist(id: string) {
    const db = await openDatabase();

    await db.delete('playlists', id);

    localPlaylists = Promise.resolve(
      (await localPlaylists).filter((playlist) => playlist.id !== id)
    );
  }

  function requestDeletePlaylist(id: string) {
    pendingDeleteId = id;
    showConfirmDeleteModal = true;
  }

  async function confirmDeletePlaylist() {
    showConfirmDeleteModal = false;
    if (pendingDeleteId !== null) {
      await deletePlaylist(pendingDeleteId);
    }
    pendingDeleteId = null;
  }

  function dragoverHandler(ev: DragEvent) {
    ev.preventDefault();
    ev.dataTransfer!.dropEffect = 'copy';
  }

  async function dropHandler(ev: DragEvent) {
    ev.preventDefault();

    for (const dataTransferItem of ev.dataTransfer!.items) {
      if (dataTransferItem.kind === 'file') {
        openPlaylistFile(dataTransferItem.getAsFile()!);
        return;
      }
    }

    modals.showOpenPlaylistErrorModal = true;
    console.error('No file found to open');
    return;
  }

  function playlistNotOpenable(id: string) {
    return currentlyOpenPlaylistIds.includes(id);
  }
</script>

<!-- before panel so that CSS rule for single-panel view works -->
<ConfirmDeleteModal bind:showModal={showConfirmDeleteModal} onOk={confirmDeletePlaylist} />

<div class="outer-container">
  <div
    class="inner-container overflow"
    role="presentation"
    ondragover={dragoverHandler}
    ondrop={dropHandler}
  >
    <div class="panel-header">
      <h2 class="panel-title">Open a playlist</h2>
    </div>

    <div>
      <button class="button" onclick={openNewPlaylist}>
        <i class="bi bi-plus-lg" aria-hidden="true"></i>
        New playlist
      </button>

      <label class="button" for={`upload-playlist-${componentId}`}>
        <i class="bi-upload" aria-hidden="true"></i>
        Upload from computer
      </label>
      <input
        class="file-input"
        accept="application/json"
        id={`upload-playlist-${componentId}`}
        type="file"
        onchange={fileChangeHandler}
      />
    </div>

    <p class="drop-notice">You can also drop a playlist file here to open it.</p>

    <h3>Recent playlists</h3>

    {#await localPlaylists then playlists}
      {#if playlists.length > 0}
        <div class="row">
          <div></div>

          <div><i>Last modified</i></div>
        </div>

        <ol class="playlist-list">
          {#each playlists.slice(0, maxPlaylists) as playlist (playlist.id)}
            <PlaylistListItem
              {playlist}
              path={playlistPath(playlist.id)}
              playlistNotOpenable={playlistNotOpenable(playlist.id)}
              duplicatePlaylist={() => duplicatePlaylist(playlist.id)}
              deletePlaylist={() => requestDeletePlaylist(playlist.id)}
            />
          {/each}
        </ol>
      {:else}
        <i>No playlists yet</i>
      {/if}
    {/await}

    {#if showMyPlaylistsLink}
      <div class="view-all-playlists">
        <a class="button" href={resolve('/my/playlists')}>
          <i class="bi-list-ul" aria-hidden="true"></i>
          View all playlists
        </a>
      </div>
    {/if}
  </div>
</div>

<style>
  .outer-container {
    max-width: 800px;
  }

  .file-input {
    display: none;
  }

  .drop-notice {
    margin: 8px 0 0 4px;
    color: #666;
    font-size: 0.85em;

    -webkit-user-select: none;
    user-select: none;
  }

  .view-all-playlists {
    margin-top: 16px;
  }

  .playlist-list {
    display: flex;
    flex-direction: column;

    list-style: none;
    padding: 0px;
    margin: 0px;
  }

  .row {
    display: flex;
    justify-content: space-between;

    padding-left: 4px;
    padding-right: 4px;
    padding-top: 6px;
    padding-bottom: 6px;
  }
</style>

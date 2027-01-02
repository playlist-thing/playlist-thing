<script lang="ts">
  import type { PlaylistLocal } from '#lib/schema/local/playlist.js';
  import { resolve } from '$app/paths';
  import type { PlaylistPath } from '#lib/editor/playlistsUrl.js';
  import { timeZone } from '#lib/editor/settings.js';
  import { formatDateTime, formatRelativeTime } from '#lib/format.js';
  import Dropdown from './Dropdown.svelte';

  interface Props {
    playlist: PlaylistLocal;
    path: PlaylistPath;
    playlistNotOpenable: boolean;
    duplicatePlaylist: () => void;
    deletePlaylist: () => void;
  }

  let { playlist, path, playlistNotOpenable, duplicatePlaylist, deletePlaylist }: Props = $props();

  let showMenu = $state(false);

  function duplicate() {
    duplicatePlaylist();
    showMenu = false;
  }

  function prettyDate(epochMilliseconds: number) {
    return formatDateTime(epochMilliseconds, $timeZone);
  }
</script>

<li>
  <div class="button-group">
    <a
      class="button transparent playlist-list-item"
      class:disabled={playlistNotOpenable}
      href={playlistNotOpenable ? undefined : resolve(path)}
      aria-disabled={playlistNotOpenable}
    >
      <span class="row">
        <span class="row-left">
          <span>
            {#if playlist.name}
              {playlist.name}
            {:else}
              <i>Untitled playlist</i>
            {/if}
          </span>

          <span class="playlist-list-item-details">
            <i class="bi-calendar" aria-hidden="true"></i>
            {#if playlist.plannedBroadcast}
              {formatDateTime(playlist.plannedBroadcast.start, $timeZone)}
            {:else}
              <i>No planned broadcast</i>
            {/if}
          </span>
        </span>

        <span class="date">
          <span class="relative-time">{formatRelativeTime(playlist.lastModifiedAt)}</span>
          <span class="absolute-time">{prettyDate(playlist.lastModifiedAt)}</span>
        </span>
      </span>
    </a>
    <Dropdown bind:showMenu duplicatePlaylist={duplicate} {deletePlaylist} />
  </div>
</li>

<style>
  .playlist-list-item {
    width: 100%;
  }

  .date {
    position: relative;
  }

  .absolute-time {
    visibility: hidden;

    position: absolute;
    right: 0;
    top: 0;

    white-space: nowrap;
  }

  .playlist-list-item:hover .relative-time {
    visibility: hidden;
  }

  .playlist-list-item:hover .absolute-time {
    visibility: visible;
  }

  .row {
    display: flex;
    justify-content: space-between;
    align-items: center;

    width: 100%;

    padding-left: 4px;
    padding-right: 4px;
    padding-top: 6px;
    padding-bottom: 6px;
  }

  .row-left {
    display: flex;
    flex-direction: column;
    align-items: start;
    gap: 3px;
  }

  .playlist-list-item-details {
    font-size: 0.9em;
  }
</style>

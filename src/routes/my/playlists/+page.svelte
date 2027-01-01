<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';

  import OpenPanel from '#lib/editor/panels/OpenPanel.svelte';
  import { playlistPath, type PlaylistPath } from '#lib/editor/playlistsUrl.js';

  function playlistPathFor(playlistId: string): PlaylistPath {
    return playlistPath('active', playlistId, new URLSearchParams());
  }

  async function openPlaylist(playlistId: string) {
    await goto(resolve(playlistPathFor(playlistId)));
  }
</script>

<svelte:head>
  <title>My Playlists</title>
</svelte:head>

<div class="app">
  <div class="playlists-panel">
    <OpenPanel {openPlaylist} playlistPath={playlistPathFor} currentlyOpenPlaylistIds={[]} />
  </div>
</div>

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100vh;
  }

  .playlists-panel {
    display: flex;
    justify-content: center;
    flex: 1;

    padding: 6px;

    overflow: auto;
  }
</style>

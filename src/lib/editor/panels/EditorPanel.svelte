<script lang="ts">
  import { page } from '$app/state';
  import { useSearchParams } from 'runed/kit';
  import {
    playlistPath,
    playlistSearchParamsSchema,
    type PlaylistParam
  } from '#lib/editor/playlistsUrl.js';
  import OpenPanel from './OpenPanel.svelte';
  import PlaylistPanel from './PlaylistPanel.svelte';

  interface Props {
    playlistId: string | null;
    param: PlaylistParam;
    currentlyOpenPlaylistIds: (string | null | undefined)[];
  }

  let { playlistId, param, currentlyOpenPlaylistIds }: Props = $props();

  const searchParams = useSearchParams(playlistSearchParamsSchema, { noScroll: true });

  function updatePlaylist(newPlaylistId: string) {
    if (param === 'active') {
      searchParams.update({ active: newPlaylistId });
    } else {
      searchParams.update({ open: newPlaylistId });
    }
  }

  function openPlaylist(newPlaylistId: string) {
    updatePlaylist(newPlaylistId);
  }

  function closePlaylist() {
    updatePlaylist('');
  }

  function playlistPathFor(playlistId: string) {
    return playlistPath(param, playlistId, searchParams.toURLSearchParams(), page.url.hash);
  }
</script>

{#if playlistId === null}
  <OpenPanel
    {openPlaylist}
    playlistPath={playlistPathFor}
    {currentlyOpenPlaylistIds}
    showMyPlaylistsLink
    maxPlaylists={5}
  />
{:else}
  {#key playlistId}
    <PlaylistPanel {playlistId} {closePlaylist} />
  {/key}
{/if}

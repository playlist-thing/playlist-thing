<script lang="ts">
  import { dev } from '$app/env';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { useSearchParams } from 'runed/kit';

  import Clock from '#lib/editor/Clock.svelte';
  import EditorPanel from '#lib/editor/panels/EditorPanel.svelte';
  import SettingsPanel from '#lib/editor/panels/SettingsPanel.svelte';

  import URLInvalidModal from '#lib/editor/modals/URLInvalidModal.svelte';
  import AddFileErrorModal from '#lib/editor/modals/AddFileErrorModal.svelte';
  import SpotifyConnectModal from '#lib/editor/modals/SpotifyConnectModal.svelte';
  import OpenPlaylistErrorModal from '#lib/editor/modals/OpenPlaylistErrorModal.svelte';

  import { openDatabase } from '#lib/db.js';
  import { apiToken, apiTokenClaims, redirectToSSOAuthorize } from '#lib/auth/api.js';
  import { displaySizeMedium } from '#lib/editor/state.svelte.js';
  import { withFreshIds } from '#lib/editor/state.svelte.js';
  import { PlaylistExportSchema } from '#lib/schema/export/playlist.js';
  import { playlistFingerprint } from '#lib/schema/fingerprint.js';
  import type { Playlist } from '#lib/schema/playlist.js';
  import {
    getMostRecentSearchParams,
    setMostRecentSearchParams
  } from '#lib/editor/recentPlaylists.js';
  import { playlistSearchParamsSchema, type PlaylistPath } from '#lib/editor/playlistsUrl.js';
  import { onMount } from 'svelte';

  // Restoration and view-mode changes replace the current history entry.
  // EditorPanel has its own instance for actions that push history entries.
  const searchParams = useSearchParams(playlistSearchParamsSchema, {
    pushHistory: false,
    noScroll: true
  });

  let settingsVisible = $state(false);
  let hydrated = $state(false);
  let restorationComplete = $state(false);
  let playlistAVisible = true;
  let playlistIdPanelA = $derived(hydrated ? searchParams.active || null : null);
  let playlistIdPanelB = $derived(hydrated ? searchParams.open || null : null);
  // The alternate panel is open whenever the `open` parameter is present, even
  // without a playlist id (then it shows the playlist picker).
  let doubleViewActive = $derived(hydrated && searchParams.open !== null);
  let playlistBVisible = $derived(hydrated && displaySizeMedium.current && doubleViewActive);
  let currentlyOpenPlaylistIds = $derived([playlistIdPanelA, playlistIdPanelB]);
  let usernameInitial = $derived(
    typeof $apiTokenClaims?.preferred_username === 'string'
      ? $apiTokenClaims.preferred_username.slice(0, 1).toUpperCase()
      : ''
  );

  $effect(() => {
    if (!restorationComplete) {
      return;
    }

    setMostRecentSearchParams(page.url.searchParams.toString());
  });

  onMount(async () => {
    hydrated = true;
    await migrateFromLocalStorageToIdb();
    await restoreRecentPlaylists();
    restorationComplete = true;
  });

  async function restoreRecentPlaylists() {
    // Only restore on /editor URLs without explicit playlist parameters.
    if (page.url.searchParams.has('active') || page.url.searchParams.has('open')) {
      return;
    }

    const storedSearchParams = getMostRecentSearchParams();
    const restoredSearchParams = new URLSearchParams(storedSearchParams ?? '');
    const parsed = playlistSearchParamsSchema.safeParse(Object.fromEntries(restoredSearchParams));
    const valid =
      storedSearchParams !== null &&
      parsed.success &&
      (parsed.data.active !== null || parsed.data.open !== null);
    const search = valid ? restoredSearchParams.toString() : 'active=';

    await goto(resolve(`/editor?${search}` as PlaylistPath), { replace: true, reset: false });
  }

  // TODO remove 2027-08 (one year after migration)
  async function migrateFromLocalStorageToIdb() {
    const storedPlaylistA = localStorage.getItem('playlistA');
    const storedPlaylistB = localStorage.getItem('playlistB');

    if (storedPlaylistA === null && storedPlaylistB === null) {
      return;
    }

    const db = await openDatabase();

    async function migratePlaylist(
      storageKey: 'playlistA' | 'playlistB',
      storedPlaylist: string | null,
      alreadyOpen: boolean
    ) {
      if (storedPlaylist === null) {
        return null;
      }

      // the old value is no longer needed, regardless of what happens below
      localStorage.removeItem(storageKey);

      if (alreadyOpen) {
        return null;
      }

      let parsed;

      try {
        parsed = JSON.parse(storedPlaylist);
      } catch (error) {
        console.error(error);
        return null;
      }

      const result = PlaylistExportSchema.safeParse(parsed);
      if (!result.success) {
        console.error(result.error);
        return null;
      }

      const playlistId = crypto.randomUUID();
      const now = Date.now();

      const importedPlaylist: Playlist & { public: boolean } = {
        ...result.data,
        public: false,
        items: withFreshIds(result.data.items),
        queue: withFreshIds(result.data.queue)
      };

      await db.add('playlists', {
        ...importedPlaylist,
        id: playlistId,
        createdAt: now,
        lastModifiedAt: now,
        syncEnabled: false,
        fingerprint: await playlistFingerprint(importedPlaylist),
        lastSyncFingerprint: null,
        readonly: false,
        showIds: [],
        djIds: []
      });

      return playlistId;
    }

    const primaryPlaylistId = await migratePlaylist(
      'playlistA',
      storedPlaylistA,
      Boolean(searchParams.active)
    );
    const secondaryPlaylistId = await migratePlaylist(
      'playlistB',
      storedPlaylistB,
      Boolean(searchParams.open)
    );

    if (primaryPlaylistId || secondaryPlaylistId) {
      // eslint-disable-next-line svelte/prefer-svelte-reactivity -- This local, non-reactive value is only mutated to build the stored query string.
      const recentSearchParams = new URLSearchParams(getMostRecentSearchParams() ?? '');
      if (primaryPlaylistId) {
        recentSearchParams.set('active', primaryPlaylistId);
      }
      if (secondaryPlaylistId) {
        recentSearchParams.set('open', secondaryPlaylistId);
      }
      setMostRecentSearchParams(recentSearchParams.toString());
    }
  }

  function showSinglePlaylistView() {
    if (searchParams.open !== null) {
      searchParams.update({ open: null });
    }
  }

  function showDoublePlaylistView() {
    if (searchParams.open === null) {
      searchParams.update({ open: '' });
    }
  }

  function toggleSettings() {
    settingsVisible = !settingsVisible;
  }
</script>

<svelte:head>
  {#if dev}
    <title>[DEV] Playlist Editor</title>
  {:else}
    <title>Playlist Editor</title>
  {/if}
</svelte:head>

<div class="app">
  <div class="controls-top">
    <div class="controls-top-row left">
      <div class="logo-banner">
        <!-- TODO logo -->
        <a href={resolve('/')} class="button transparent">
          <span class="banner-text">playlist-thing</span>
        </a>
      </div>

      <div class="button-group sm-hide">
        <button
          class="button"
          class:inverted={!doubleViewActive}
          disabled={!doubleViewActive}
          onclick={showSinglePlaylistView}
        >
          <i class="bi-window"></i>
          <span class="visually-hidden">Single playlist view</span>
        </button>
        <button
          class="button"
          class:inverted={doubleViewActive}
          disabled={doubleViewActive}
          onclick={showDoublePlaylistView}
        >
          <i class="bi-window-split"></i>
          <span class="visually-hidden">Double playlist view</span>
        </button>
      </div>
    </div>

    <div class="controls-top-row middle">
      {#if dev}
        <div class="dev-mode-indicator">
          <strong>DEV MODE</strong>
        </div>
      {/if}

      <Clock />
    </div>

    <div class="controls-top-row right">
      {#if !$apiToken}
        <button class="button transparent sm-hide" onclick={redirectToSSOAuthorize}>
          <i class="bi-box-arrow-in-right" aria-hidden="true"></i>
          <span class="sm-visually-hidden">Sign in</span>
        </button>
      {/if}
      <button class="button transparent" class:inverted={settingsVisible} onclick={toggleSettings}>
        {#if $apiToken}
          <span class="setting-avatar">{usernameInitial}</span>
        {:else}
          <i class="bi-gear" aria-hidden="true"></i>
        {/if}
        <span class="sm-visually-hidden">Settings</span>
      </button>
    </div>
  </div>

  <div class="panels">
    {#if playlistAVisible}
      <EditorPanel playlistId={playlistIdPanelA} param="active" {currentlyOpenPlaylistIds} />
    {/if}
    {#if playlistBVisible}
      <EditorPanel playlistId={playlistIdPanelB} param="open" {currentlyOpenPlaylistIds} />
    {/if}
    {#if settingsVisible}
      <SettingsPanel close={toggleSettings} />
    {/if}
  </div>
</div>

<URLInvalidModal />
<AddFileErrorModal />
<SpotifyConnectModal />
<OpenPlaylistErrorModal />

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100vh;
  }

  .controls-top {
    display: flex;
    align-items: center;

    padding: 6px;
  }

  .controls-top-row {
    display: flex;
    align-items: center;
  }

  .controls-top-row.left,
  .controls-top-row.right {
    flex: 1;
  }

  .controls-top-row.right {
    justify-content: flex-end;
  }

  .logo-banner {
    padding-right: 10px;
  }

  .banner-text {
    font-size: 1.1em;
    font-weight: bold;
  }

  .panels {
    display: flex;
    justify-content: center;
    flex: 1;

    padding-left: 6px;
    padding-right: 6px;
    padding-bottom: 6px;

    overflow: auto;
  }

  .setting-avatar {
    display: flex;
    justify-content: center;
    align-items: center;

    width: 1.5em;
    height: 1.5em;
    border-radius: 50%;

    background-color: #333;
    color: #fff;
  }

  .dev-mode-indicator {
    padding-left: 20px;
    padding-right: 20px;
    padding-top: 10px;
    padding-bottom: 10px;

    background-color: #000;
    color: #fff;

    border-radius: 3px;
  }
</style>

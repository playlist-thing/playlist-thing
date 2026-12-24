<script lang="ts">
  import { clock } from '#lib/clock.js';
  import { timeZone } from '#lib/editor/settings.js';
  import { formatDateTime, formatDuration } from '#lib/format.js';
  import {
    currentlyBroadcasting,
    defaultBroadcastDurationMs,
    type PlannedBroadcast
  } from '#lib/schema/playlist.js';

  import ManageBroadcastsModal from './broadcasts/ManageBroadcastsModal.svelte';
  import StartBroadcastModal from './broadcasts/StartBroadcastModal.svelte';
  import StopBroadcastModal from './broadcasts/StopBroadcastModal.svelte';

  interface Props {
    plannedBroadcast: PlannedBroadcast | null;
    readonly: boolean;
  }

  let { plannedBroadcast = $bindable(), readonly }: Props = $props();

  let showManageBroadcastsModal = $state(false);
  let showStopBroadcastModal = $state(false);
  let showStartBroadcastModal = $state(false);

  let currentlyBroadcastingPlaylist = $derived(
    plannedBroadcast !== null && currentlyBroadcasting(plannedBroadcast, clock.now)
  );

  let timeLeft = $derived.by(() => {
    if (plannedBroadcast === null) return 0;

    const end = plannedBroadcast.start + plannedBroadcast.durationMs;
    return Math.max(0, Math.ceil((end - clock.now) / 1000));
  });

  let nextBroadcast = $derived(
    plannedBroadcast !== null && plannedBroadcast.start > clock.now ? plannedBroadcast : null
  );

  let timeUntilBroadcast = $derived.by(() => {
    if (nextBroadcast === null) return 0;

    return Math.max(0, Math.ceil((nextBroadcast.start - clock.now) / 1000));
  });
  // only count down during the final hour before the broadcast starts
  let showCountdownUntilBroadcast = $derived(
    timeUntilBroadcast > 0 && timeUntilBroadcast < 60 * 60
  );

  let broadcastIsPast = $derived(
    plannedBroadcast !== null && plannedBroadcast.start + plannedBroadcast.durationMs <= clock.now
  );

  let broadcastSummary = $derived.by(() => {
    if (plannedBroadcast === null) return '';
    if (currentlyBroadcastingPlaylist) return 'Currently broadcasting';
    if (nextBroadcast !== null) return 'Broadcast upcoming';
    if (broadcastIsPast) return 'Broadcast finished';
    return '';
  });

  function stopBroadcast() {
    const currentDate = Date.now();

    if (plannedBroadcast === null || !currentlyBroadcasting(plannedBroadcast, currentDate)) return;

    plannedBroadcast.durationMs = currentDate - plannedBroadcast.start;
  }

  function startBroadcast(duration: number) {
    if (plannedBroadcast !== null) return;

    plannedBroadcast = { start: Date.now(), stationId: null, durationMs: duration };
  }
</script>

<div class="control-buttons">
  <button
    class="button"
    class:disabled={readonly}
    disabled={readonly}
    onclick={() => (showManageBroadcastsModal = true)}
  >
    {#if plannedBroadcast !== null}
      <span>
        <i class="bi bi-calendar" aria-hidden="true"></i>
        Change broadcast
      </span>

      <span class="hint">
        {broadcastSummary}
      </span>
    {:else}
      <span>
        <i class="bi bi-calendar" aria-hidden="true"></i>
        Plan broadcast
      </span>
    {/if}
  </button>

  {#if currentlyBroadcastingPlaylist}
    <button
      class="button danger"
      class:disabled={readonly}
      disabled={readonly}
      onclick={() => (showStopBroadcastModal = true)}
    >
      <span>
        <i class="bi bi-stop-fill" aria-hidden="true"></i>
        Stop broadcast now
      </span>

      <span class="hint">
        <span class="hint-countdown">
          {formatDuration(timeLeft)} left
        </span>
      </span>
    </button>
  {:else}
    <button
      class="button"
      class:disabled={readonly || plannedBroadcast !== null}
      disabled={readonly || plannedBroadcast !== null}
      onclick={() => (showStartBroadcastModal = true)}
    >
      <span>
        <i class="bi bi-broadcast" aria-hidden="true"></i>
        Start broadcast now
      </span>

      {#if plannedBroadcast !== null}
        {#if nextBroadcast !== null && timeUntilBroadcast > 0}
          <span class="hint">
            <span class="hint-countdown">
              {#if showCountdownUntilBroadcast}
                will start in {formatDuration(timeUntilBroadcast)}
              {:else}
                will start on {formatDateTime(nextBroadcast.start, $timeZone)}
              {/if}
            </span>
          </span>
        {:else}
          <span class="hint">
            broadcast on {formatDateTime(plannedBroadcast.start, $timeZone)}
          </span>
        {/if}
      {/if}
    </button>
  {/if}
</div>

<ManageBroadcastsModal
  bind:showModal={showManageBroadcastsModal}
  {plannedBroadcast}
  saveBroadcast={(newBroadcast) => {
    plannedBroadcast = newBroadcast;
  }}
/>
<StopBroadcastModal bind:showModal={showStopBroadcastModal} {stopBroadcast} />
<StartBroadcastModal
  bind:showModal={showStartBroadcastModal}
  duration={plannedBroadcast?.durationMs ?? defaultBroadcastDurationMs}
  {startBroadcast}
/>

<style>
  .control-buttons {
    display: flex;
    gap: 4px;

    padding: 6px;
  }

  .control-buttons > .button {
    display: flex;
    flex-direction: column;

    width: 100%;
  }

  .hint {
    font-size: 0.8em;
  }

  .hint-countdown {
    font-variant-numeric: tabular-nums;
  }
</style>

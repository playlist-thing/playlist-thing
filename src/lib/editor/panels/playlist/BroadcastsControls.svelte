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

  let currentlyBroadcastingAny = $derived(
    plannedBroadcast !== null && currentlyBroadcasting(plannedBroadcast, clock.now)
  );

  let timeLeft = $derived.by(() => {
    if (plannedBroadcast === null) return 0;

    const end = plannedBroadcast.start + plannedBroadcast.duration;
    return Math.max(0, Math.ceil((end - clock.now) / 1000));
  });

  let nextBroadcast = $derived(
    plannedBroadcast !== null && plannedBroadcast.start > clock.now ? plannedBroadcast : null
  );

  let timeUntilNext = $derived.by(() => {
    if (nextBroadcast === null) return 0;

    return Math.max(0, Math.ceil((nextBroadcast.start - clock.now) / 1000));
  });
  // only count down during the final hour before the broadcast starts
  let showCountdownUntilNextBroadcast = $derived(timeUntilNext > 0 && timeUntilNext < 60 * 60);

  let broadcastIsPast = $derived(
    plannedBroadcast !== null && plannedBroadcast.start + plannedBroadcast.duration <= clock.now
  );

  let broadcastSummary = $derived.by(() => {
    if (plannedBroadcast === null) return '';
    if (currentlyBroadcastingAny) return 'current';
    if (nextBroadcast !== null) return 'future';
    if (broadcastIsPast) return 'past';
    return '';
  });

  function stopBroadcast() {
    const currentDate = Date.now();

    if (plannedBroadcast === null || !currentlyBroadcasting(plannedBroadcast, currentDate)) return;

    plannedBroadcast.duration = currentDate - plannedBroadcast.start;
  }

  function startBroadcast(duration: number) {
    if (plannedBroadcast !== null) return;

    plannedBroadcast = { start: Date.now(), stationId: null, duration };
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
        Add broadcast
      </span>
    {/if}
  </button>

  {#if currentlyBroadcastingAny}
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

      {#if nextBroadcast !== null && timeUntilNext > 0}
        <span class="hint">
          <span class="hint-countdown">
            {#if showCountdownUntilNextBroadcast}
              will start in {formatDuration(timeUntilNext)}
            {:else}
              will start on {formatDateTime(nextBroadcast.start, $timeZone)}
            {/if}
          </span>
        </span>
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
  duration={plannedBroadcast?.duration ?? defaultBroadcastDurationMs}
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

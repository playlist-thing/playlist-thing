<script lang="ts">
  import { clock } from '#lib/clock.js';
  import { timeZone } from '#lib/editor/settings.ts';
  import { formatDateTime, formatDuration } from '#lib/format.ts';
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

  type BroadcastState =
    | { state: 'noPlannedBroadcast' }
    | { state: 'broadcastUpcoming'; broadcast: PlannedBroadcast; countdown: number | null }
    | { state: 'currentlyBroadcasting'; broadcast: PlannedBroadcast; countdown: number }
    | { state: 'broadcastFinished'; broadcast: PlannedBroadcast };

  let broadcastState = $derived.by((): BroadcastState => {
    if (plannedBroadcast === null) {
      return { state: 'noPlannedBroadcast' };
    }

    const now = clock.now;
    const end = plannedBroadcast.start + plannedBroadcast.durationMs;

    if (now < plannedBroadcast.start) {
      const secondsUntilStart = Math.ceil((plannedBroadcast.start - now) / 1000);

      return {
        state: 'broadcastUpcoming',
        broadcast: plannedBroadcast,
        // only show a countdown during the final hour before the broadcast starts
        countdown: secondsUntilStart < 60 * 60 ? secondsUntilStart : null
      };
    }

    if (now < end) {
      return {
        state: 'currentlyBroadcasting',
        broadcast: plannedBroadcast,
        countdown: Math.ceil((end - now) / 1000)
      };
    }

    return { state: 'broadcastFinished', broadcast: plannedBroadcast };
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

{#if broadcastState.state === 'noPlannedBroadcast'}
  <div class="control-buttons">
    <button
      class="button"
      class:disabled={readonly}
      disabled={readonly}
      onclick={() => (showManageBroadcastsModal = true)}
    >
      <span>
        <i class="bi bi-calendar" aria-hidden="true"></i>
        Plan broadcast
      </span>
    </button>

    <button
      class="button"
      class:disabled={readonly}
      disabled={readonly}
      onclick={() => (showStartBroadcastModal = true)}
    >
      <span>
        <i class="bi bi-broadcast" aria-hidden="true"></i>
        Start broadcast now
      </span>
    </button>
  </div>
{:else}
  <div class="row" class:currently-broadcasting={broadcastState.state === 'currentlyBroadcasting'}>
    <div class="broadcast-info">
      <span class="broadcast-info-title">
        {#if broadcastState.state === 'broadcastUpcoming'}
          Broadcast upcoming
        {:else if broadcastState.state === 'currentlyBroadcasting'}
          Currently broadcasting
        {:else if broadcastState.state === 'broadcastFinished'}
          Broadcast finished
        {/if}
      </span>

      <span class="broadcast-info-details">
        <i class="bi bi-calendar" aria-hidden="true"></i>

        {formatDateTime(broadcastState.broadcast.start, $timeZone)}

        {#if broadcastState.state === 'broadcastUpcoming' && broadcastState.countdown !== null}
          <span class="broadcast-info-label">starts in</span>
          {formatDuration(broadcastState.countdown)}
        {/if}

        {#if broadcastState.state !== 'currentlyBroadcasting'}
          <span class="broadcast-info-label">for</span>
          {formatDuration(broadcastState.broadcast.durationMs, true)}
        {:else}
          <span class="broadcast-info-label currently-broadcasting">ends in</span>
          {formatDuration(broadcastState.countdown)}
        {/if}
      </span>
    </div>

    <div class="button-group">
      {#if broadcastState.state !== 'currentlyBroadcasting'}
        <button
          class="button"
          class:disabled={readonly}
          disabled={readonly}
          onclick={() => (showManageBroadcastsModal = true)}
        >
          <i class="bi-pencil" aria-hidden="true"></i>
          <span class="visually-hidden">Edit</span>
        </button>

        <button
          class="button"
          class:disabled={readonly}
          disabled={readonly}
          onclick={() => (plannedBroadcast = null)}
        >
          <i class="bi-trash" aria-hidden="true"></i>
          <span class="visually-hidden">Delete</span>
        </button>
      {:else}
        <button
          class="button"
          class:disabled={readonly}
          disabled={readonly}
          onclick={() => (showStopBroadcastModal = true)}
        >
          <i class="bi-stop-fill" aria-hidden="true"></i>
          Stop now
        </button>
      {/if}
    </div>
  </div>
{/if}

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

  .row {
    display: flex;
    justify-content: space-between;

    padding: 5px;
    border-radius: var(--button-border-radius);
  }

  .row.currently-broadcasting {
    background-color: var(--danger-color);
    color: #fff;
  }

  .broadcast-info {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .broadcast-info-title {
    font-size: 0.9em;
  }

  .broadcast-info-details {
    font-size: 1.1em;
    font-variant-numeric: tabular-nums;
  }

  .broadcast-info-label {
    color: #aaa;
  }

  .broadcast-info-label.currently-broadcasting {
    color: #fff;
  }
</style>

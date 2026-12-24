<script lang="ts">
  import { clock } from '#lib/clock.js';
  import { formatInputDateTime, parseInputDateTime } from '#lib/format.js';
  import { timeZone } from '#lib/editor/settings.js';
  import { currentlyBroadcasting, type PlannedBroadcast } from '#lib/schema/playlist.js';

  import BroadcastDurationInput from './BroadcastDurationInput.svelte';

  interface Props {
    broadcast: PlannedBroadcast;
    deleteBroadcast: () => void;
  }

  let { broadcast = $bindable(), deleteBroadcast }: Props = $props();

  let currentlyBroadcastingThis = $derived(currentlyBroadcasting(broadcast, clock.now));

  let componentId = $props.id();
</script>

<li class="broadcast-list-item">
  <div class="broadcast-info">
    {#if currentlyBroadcastingThis}
      <div class="currently-broadcasting-indicator">
        <i class="bi bi-broadcast" aria-hidden="true"></i>
        Currently broadcasting
      </div>
    {/if}

    <BroadcastDurationInput
      value={broadcast.duration}
      onNewValue={(newDuration) => (broadcast.duration = newDuration)}
    />

    <div class="broadcast-inputs">
      <div class="flex-column">
        <label class="label" for={`start-${componentId}`}>Start</label>
        <input
          class="input-text"
          type="datetime-local"
          id={`start-${componentId}`}
          bind:value={
            () => formatInputDateTime(broadcast.start, $timeZone),
            (newValue) => {
              const epochOffsetMs = parseInputDateTime(newValue, $timeZone);
              if (!Number.isNaN(epochOffsetMs)) broadcast.start = epochOffsetMs;
            }
          }
        />
      </div>
    </div>
  </div>

  <button class="button" onclick={deleteBroadcast}>
    <i class="bi-trash" aria-hidden="true"></i>
    <span class="visually-hidden">Delete</span>
  </button>
</li>

<style>
  .broadcast-list-item {
    display: flex;
    justify-content: space-between;
    gap: 5px;
  }

  .broadcast-info {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .currently-broadcasting-indicator {
    color: var(--danger-color);
  }

  .broadcast-inputs {
    display: flex;
    gap: 5px;
  }
</style>

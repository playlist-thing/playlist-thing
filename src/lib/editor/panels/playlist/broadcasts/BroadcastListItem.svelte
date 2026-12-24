<script lang="ts">
  import { clock } from '#lib/clock.js';
  import { formatInputDateTime, parseInputDateTime } from '#lib/format.js';
  import { timeZone } from '#lib/editor/settings.js';
  import { currentlyBroadcasting, type PlannedBroadcast } from '#lib/schema/playlist.js';

  import BroadcastDurationInput from './BroadcastDurationInput.svelte';

  interface Props {
    broadcast: PlannedBroadcast;
  }

  let { broadcast = $bindable() }: Props = $props();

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

      <BroadcastDurationInput
        value={broadcast.durationMs}
        onNewValue={(newDuration) => (broadcast.durationMs = newDuration)}
      />
    </div>
  </div>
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

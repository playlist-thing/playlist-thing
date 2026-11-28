<script lang="ts">
  import { clock } from '#lib/clock.js';
  import { timeZone } from '#lib/editor/settings.js';
  import { formatDateTime, formatDuration } from '#lib/format.js';
  import { currentlyBroadcasting, type Broadcast } from '#lib/schema/playlist.js';

  import ManageBroadcastsModal from './broadcasts/ManageBroadcastsModal.svelte';
  import StartBroadcastModal from './broadcasts/StartBroadcastModal.svelte';
  import StopBroadcastModal from './broadcasts/StopBroadcastModal.svelte';

  interface Props {
    broadcasts: Broadcast[];
    broadcastDurationMs: number;
    readonly: boolean;
  }

  let { broadcasts = $bindable(), broadcastDurationMs = $bindable(), readonly }: Props = $props();

  let showManageBroadcastsModal = $state(false);
  let showStopBroadcastModal = $state(false);
  let showStartBroadcastModal = $state(false);

  let currentlyBroadcastingList = $derived(
    broadcasts.filter((broadcast) =>
      currentlyBroadcasting(broadcast, broadcastDurationMs, clock.now)
    )
  );
  let currentlyBroadcastingCount = $derived(currentlyBroadcastingList.length);
  let currentlyBroadcastingAny = $derived(currentlyBroadcastingCount > 0);

  let timeLeft = $derived.by(() => {
    const end = Math.min(
      ...currentlyBroadcastingList.map((broadcast) => broadcast.start + broadcastDurationMs)
    );
    return Math.max(0, Math.ceil((end - clock.now) / 1000));
  });

  let nextBroadcastList = $derived(
    broadcasts.filter((broadcast) => broadcast.start > clock.now).sort((a, b) => a.start - b.start)
  );

  let timeUntilNext = $derived.by(() => {
    if (nextBroadcastList.length === 0) return 0;

    return Math.max(0, Math.ceil((nextBroadcastList[0].start - clock.now) / 1000));
  });
  // only count down during the final hour before the broadcast starts
  let showCountdownUntilNextBroadcast = $derived(timeUntilNext > 0 && timeUntilNext < 60 * 60);

  let pastBroadcastCount = $derived(
    broadcasts.filter((broadcast) => broadcast.start + broadcastDurationMs <= clock.now).length
  );
  let futureBroadcastCount = $derived(
    broadcasts.filter((broadcast) => broadcast.start > clock.now).length
  );

  let broadcastsSummary = $derived(
    [
      { count: pastBroadcastCount, label: 'past' },
      { count: currentlyBroadcastingCount, label: 'current' },
      { count: futureBroadcastCount, label: 'future' }
    ]
      .filter(({ count }) => count > 0)
      .map(({ count, label }) => `${count} ${label}`)
      .join(', ')
  );

  function stopBroadcast() {
    const currentDate = Date.now();

    const activeStarts = broadcasts
      .filter((broadcast) => currentlyBroadcasting(broadcast, broadcastDurationMs, currentDate))
      .map((broadcast) => broadcast.start);

    if (activeStarts.length === 0) return;

    // shrink the shared duration so the earliest active broadcast ends now
    broadcastDurationMs = currentDate - Math.min(...activeStarts);
  }

  function startBroadcast(duration: number) {
    broadcastDurationMs = duration;
    broadcasts.push({ start: Date.now(), stationId: null });
  }
</script>

<div class="control-buttons">
  <button
    class="button"
    class:disabled={readonly}
    disabled={readonly}
    onclick={() => (showManageBroadcastsModal = true)}
  >
    {#if broadcasts.length > 0}
      <span>
        <i class="bi bi-calendar" aria-hidden="true"></i>
        Change broadcasts
      </span>

      <span class="hint">
        {broadcastsSummary}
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
        {#if currentlyBroadcastingCount > 1}
          Multiple broadcasts
        {:else}
          <span class="hint-countdown">
            {formatDuration(timeLeft)} left
          </span>
        {/if}
      </span>
    </button>
  {:else}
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

      {#if timeUntilNext > 0}
        <span class="hint">
          <span class="hint-countdown">
            {#if showCountdownUntilNextBroadcast}
              will start in {formatDuration(timeUntilNext)}
            {:else}
              will start on {formatDateTime(nextBroadcastList[0].start, $timeZone)}
            {/if}
          </span>
        </span>
      {/if}
    </button>
  {/if}
</div>

<ManageBroadcastsModal
  bind:showModal={showManageBroadcastsModal}
  {broadcasts}
  {broadcastDurationMs}
  saveBroadcasts={(newBroadcasts, newBroadcastDurationMs) => {
    broadcasts = newBroadcasts;
    broadcastDurationMs = newBroadcastDurationMs;
  }}
/>
<StopBroadcastModal bind:showModal={showStopBroadcastModal} {stopBroadcast} />
<StartBroadcastModal
  bind:showModal={showStartBroadcastModal}
  duration={broadcastDurationMs}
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

<script lang="ts">
  import { defaultBroadcastDurationMs, type PlannedBroadcast } from '#lib/schema/playlist.js';

  import OkCancelModal from '#lib/ui/OkCancelModal.svelte';
  import BroadcastListItem from './BroadcastListItem.svelte';
  import CurrentTimeInfo from './CurrentTimeInfo.svelte';

  interface Props {
    showModal: boolean;
    plannedBroadcast: PlannedBroadcast | null;
    saveBroadcast: (broadcast: PlannedBroadcast | null) => void;
  }

  let { showModal = $bindable(), plannedBroadcast, saveBroadcast }: Props = $props();

  let editingBroadcast: PlannedBroadcast | null = $state(null);

  $effect(() => {
    if (showModal) {
      const broadcastSnapshot = $state.snapshot(plannedBroadcast);
      editingBroadcast = broadcastSnapshot === null ? null : { ...broadcastSnapshot };
    }
  });

  function finalizeAndSaveBroadcast() {
    saveBroadcast($state.snapshot(editingBroadcast));
  }

  function addBroadcast() {
    if (editingBroadcast !== null) return;

    editingBroadcast = {
      start: Date.now(),
      stationId: null,
      durationMs: defaultBroadcastDurationMs
    };
  }

  function deleteBroadcast() {
    editingBroadcast = null;
  }
</script>

<OkCancelModal bind:showModal title="Edit planned broadcast" onOk={finalizeAndSaveBroadcast}>
  <div class="content">
    <CurrentTimeInfo />

    {#if editingBroadcast !== null}
      <ul class="broadcast-list">
        <BroadcastListItem bind:broadcast={editingBroadcast} />
      </ul>

      <button class="button" onclick={deleteBroadcast}>
        <i class="bi-trash" aria-hidden="true"></i>
        Delete broadcast
      </button>
    {:else}
      <button class="button" onclick={addBroadcast}>
        <i class="bi-plus-lg" aria-hidden="true"></i>
        Add broadcast
      </button>
    {/if}
  </div>

  {#snippet buttonOkContent()}
    <i class="bi-floppy" aria-hidden="true"></i>
    Save
  {/snippet}

  {#snippet buttonCancelContent()}
    <i class="bi-x-lg" aria-hidden="true"></i>
    Cancel
  {/snippet}
</OkCancelModal>

<style>
  .content {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .broadcast-list {
    display: flex;
    flex-direction: column;
    gap: 5px;

    list-style: none;
    padding: 0px;
    margin: 0px;
  }
</style>

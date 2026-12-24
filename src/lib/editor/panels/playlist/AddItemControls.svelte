<script lang="ts">
  import AddUrlModal from './AddUrlModal.svelte';

  interface Props {
    addEmpty: () => void;
    addAirBreak: () => void;
    addUrl: (url: string) => void;
    addFile: (file: File) => Promise<void>;
    readonly: boolean;
  }

  let { addEmpty, addAirBreak, addUrl, addFile, readonly }: Props = $props();

  let showAddUrlModal = $state(false);
  let draggingOverDepth = $state(0);

  let componentId = $props.id();

  function fileChangeHandler(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];

    // Allow selecting the same file again after an error.
    input.value = '';

    if (file) {
      void addFile(file);
    }
  }

  function dragEnterHandler() {
    if (readonly) return;

    draggingOverDepth += 1;
  }

  function dragLeaveHandler() {
    if (readonly) return;

    draggingOverDepth -= 1;
  }

  function dropHandler() {
    if (readonly) return;

    // event will bubble up and will be handled by parent component(s)
    draggingOverDepth -= 1;
  }
</script>

<div
  class={['bottom', draggingOverDepth > 0 && 'dragging-over']}
  role="list"
  ondragenter={dragEnterHandler}
  ondragleave={dragLeaveHandler}
  ondrop={dropHandler}
>
  <div class="bottom-header">
    <i class="bi-plus-lg"></i>
    {#if draggingOverDepth > 0}
      Drop here to add to queue
    {:else}
      Add to queue
    {/if}
  </div>

  <div class="add-item-buttons">
    <div class="button-group">
      <button class="button" class:disabled={readonly} disabled={readonly} onclick={addEmpty}>
        <i class="bi bi-music-note" aria-hidden="true"></i>
        Add song
      </button>
      <label class="button" class:disabled={readonly} for={`add-file-${componentId}`}>
        <i class="bi bi-file-earmark-music" aria-hidden="true"></i>
        From File
      </label>
      <input
        class="file-input"
        id={`add-file-${componentId}`}
        type="file"
        disabled={readonly}
        onchange={fileChangeHandler}
      />
      <button
        class="button"
        class:disabled={readonly}
        disabled={readonly}
        onclick={() => (showAddUrlModal = true)}
      >
        <i class="bi bi-link-45deg" aria-hidden="true"></i>
        From URL
      </button>
    </div>

    <div class="button-group">
      <button class="button" class:disabled={readonly} disabled={readonly} onclick={addAirBreak}>
        <i class="bi bi-mic" aria-hidden="true"></i>
        Add air break
      </button>
    </div>
  </div>

  <div class="bottom-hint">Only song metadata is stored, no audio is stored.</div>
</div>

<AddUrlModal bind:showModal={showAddUrlModal} {addUrl} />

<style>
  .bottom {
    display: flex;
    flex-direction: column;

    padding: 3px;
  }

  .bottom.dragging-over {
    border: 3px solid #666;
    padding: 0px;
  }

  .bottom-header {
    padding: 14px 3px 10px;

    color: #666;
  }

  .add-item-buttons {
    display: flex;
    gap: 4px;

    padding: 6px 3px;
  }

  .add-item-buttons > .button-group {
    width: 100%;
  }

  .button-group > .button {
    width: 100%;
  }

  .file-input {
    display: none;
  }

  .bottom-hint {
    padding-left: 3px;

    color: #666;
    font-size: 0.85em;
  }
</style>

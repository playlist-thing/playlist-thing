<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';

  import { formatDuration, parseDuration } from '#lib/format.js';

  interface Props extends Omit<HTMLInputAttributes, 'value' | 'disabled'> {
    value: number | null;
    onNewValue: (newValue: number | null) => void;
    showClear?: boolean;
    disabled?: boolean;
  }

  let { value, onNewValue, showClear = true, disabled = false, ...rest }: Props = $props();

  let inputElement: HTMLInputElement;

  function formatValue(value: number | null) {
    return value === null ? '' : formatDuration(value, true);
  }

  function commit() {
    const parsed = parseDuration(inputElement.value, true);

    if (parsed === undefined) {
      inputElement.value = formatValue(value);
      return;
    }

    inputElement.value = formatValue(parsed);
    onNewValue(parsed);
  }

  function clear() {
    inputElement.value = formatValue(null);
    onNewValue(null);
  }
</script>

<div class="start-offset-input">
  <input
    class="input-text"
    type="text"
    placeholder="Not set"
    bind:this={inputElement}
    value={formatValue(value)}
    onfocusout={commit}
    {disabled}
    {...rest}
  />

  {#if showClear && value !== null && !disabled}
    <button
      type="button"
      class="button transparent clear"
      onclick={clear}
      title="Clear start offset"
      aria-label="Clear start offset"
    >
      <i class="bi-x-lg" aria-hidden="true"></i>
    </button>
  {/if}
</div>

<style>
  .start-offset-input {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .start-offset-input input {
    flex: 1 1 auto;
    min-width: 0;
  }

  .clear {
    flex: 0 0 auto;
    padding: 0.45em 0.5em;
    color: #666;
  }
</style>

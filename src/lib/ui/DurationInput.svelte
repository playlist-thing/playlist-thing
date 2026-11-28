<script lang="ts">
  import { formatDuration, parseDuration } from '#lib/format.js';
  import type { HTMLInputAttributes } from 'svelte/elements';

  interface Props extends HTMLInputAttributes {
    value: number;
    onNewValue: (newValue: number) => void;
    withMilliseconds?: boolean;
  }

  let { value, onNewValue, withMilliseconds = false, ...rest }: Props = $props();

  let durationInputElement: HTMLInputElement;

  function inputDuration() {
    const raw = durationInputElement.value;
    const newValue = withMilliseconds ? parseDuration(raw, true) : parseDuration(raw, false);

    if (newValue === undefined || newValue === null) {
      durationInputElement.value = formatDuration(value, withMilliseconds);
      return;
    }

    durationInputElement.value = formatDuration(newValue, withMilliseconds);
    onNewValue(newValue);
  }
</script>

<input
  class="input-text"
  type="text"
  bind:this={durationInputElement}
  value={formatDuration(value, withMilliseconds)}
  onfocusout={inputDuration}
  {...rest}
/>

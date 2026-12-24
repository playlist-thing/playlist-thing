<script lang="ts">
  import { exportSettings, importSettings } from '#lib/editor/settings.js';

  let importSuccess = $state(false);

  let componentId = $props.id();

  async function importSettingsFile(file: File) {
    await importSettings(file);
    importSuccess = true;
  }

  function fileChangeHandler(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];

    // Allow selecting the same file again after an error.
    input.value = '';

    if (file) {
      void importSettingsFile(file);
    }
  }
</script>

<h4>Export</h4>

<div class="input-block">
  <button class="button" onclick={exportSettings}>
    <i class="bi-box-arrow-up-right" aria-hidden="true"></i>
    Export settings
  </button>
</div>

<h4>Import</h4>

<p><strong>Warning: this will overwrite all current settings.</strong></p>

<div class="input-block">
  <label class="button" for={`import-file-${componentId}`}>
    <i class="bi-box-arrow-in-down-right" aria-hidden="true"></i>
    Import settings file
  </label>
  <input
    class="file-input"
    accept="application/json"
    id={`import-file-${componentId}`}
    type="file"
    onchange={fileChangeHandler}
  />
</div>

{#if importSuccess}
  <p>
    <i class="bi-check-lg"></i>
    Import successful
  </p>
{/if}

<style>
  .input-block {
    display: flex;
    flex-direction: column;
  }

  .file-input {
    display: none;
  }
</style>

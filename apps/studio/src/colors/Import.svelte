<script>
  import { Button } from "@stylos/ui";
  import { previewImport } from "./import.mjs";
  let { config, engine, definition, apply, disabled } = $props();
  let dialog, file;
  let plan = $state.raw(), error = $state(""), reading = $state(false);
  let request = 0;
  async function load(input) {
    const id = ++request;
    plan = undefined;
    error = "";
    reading = !!input;
    if (!input) return;
    try {
      if (input.size > 4 * 1024 * 1024) throw new Error("Select a change file smaller than 4 MB.");
      const text = await input.text();
      if (id !== request) return;
      plan = { base: config, ...previewImport(definition.colors, engine, config, JSON.parse(text)) };
    } catch (reason) {
      if (id === request) error = reason.message;
    } finally {
      if (id === request) reading = false;
    }
  }
  function accept() {
    if (plan.base !== config) return;
    if (apply(() => plan.configuration)) dialog.close();
    else error = "Cannot apply these changes to this project.";
  }
</script>

<button class="plain" {disabled} onclick={() => dialog.showModal()}>Import</button>
<dialog class="color-picker" bind:this={dialog} aria-label="Import colors" onclose={() => { file.value = ""; load(); }}>
  <h2>Import colors</h2>
  <p>Choose a Colors change file (.json). Only the entries listed below will change.</p>
  <input type="file" accept=".json,application/json" aria-label="Colors file" bind:this={file} onchange={() => load(file.files[0])} />
  {#if reading}<p>Checking file…</p>{/if}
  {#if error}<p role="alert" class="warning">{error}</p>{/if}
  {#if plan}
    <h3>{plan.changes.length} changes</h3>
    {#if plan.base !== config}<p class="warning">The draft changed. Reopen this file to review it again.</p>{/if}
    <div class="changes">
      {#each plan.changes as entry (entry.mode + ":" + entry.path)}
        <div>
          <strong>{entry.mode} · {entry.path}</strong>
          {#each [[entry.before,entry.original], [entry.after,entry.point]] as [value, point], i (i)}
            {#if i}<span>→</span>{/if}
            <span>
              {#if value?.startsWith("#")}<i style:background={value}></i>{/if}
              {value ?? "New"}
              {#if point}<small>{point.space} {point.lch.join(" ")}</small>{/if}
            </span>
          {/each}
        </div>
      {/each}
    </div>
  {/if}
  <div class="line end">
    <button class="plain" onclick={() => dialog.close()}>Cancel</button>
    <Button size="small" labelText="Apply changes" state={disabled || !plan?.changes.length || plan.base !== config ? "disabled" : "default"} onclick={accept} />
  </div>
</dialog>

<style>
  h2, h3, input { margin-bottom: 14px }
  .changes { max-height: 48vh; overflow: auto; font-size: 13px; margin-bottom: 12px }
  .changes div { display: grid; grid-template-columns: 2fr 1fr auto 1fr; gap: 12px; padding: 8px; border-bottom: 1px solid var(--line); overflow-wrap: anywhere }
  small { display: block; color: var(--sub) }
  i { display: inline-block; vertical-align: middle; width: 18px; height: 18px; margin-right: 6px; border-radius: 4px }
</style>

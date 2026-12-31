<script>
  import { Button } from "@stylos/ui";
  let { engine, config, path, space, modes, apply, disabled, select } = $props();
  let dialog, open = $state(false);
  let target = $state("Step"), action = $state("Lightness"), number = $state(650);
  const [hue, step] = $derived(path.split("/"));
  const insert = $derived(action === "Add step");
  const plan = $derived.by(() => {
    if (!open) return null;
    const selection = target === "Step" ? { kind:"steps", steps:[Number(step)] }
      : target === "Row" ? { kind:"rows", hues:[hue] } : { kind:"all" };
    const operation = action === "Map to sRGB" ? { kind:"fitSrgb" }
      : action === "Reset" ? { kind:"reset" }
      : { kind:"copy", from:path, space, channel:action.toLowerCase() };
    try {
      return engine.editPalette(config, insert ? { kind:"addStep", step:number, space }
        : { kind:"edit", modes, target:selection, operation });
    } catch (reason) {
      return { error:reason.message };
    }
  });
  function accept() {
    if (apply(() => plan.configuration)) {
      if (insert) select(String(number));
      dialog.close();
    }
  }
</script>

<button class="plain" {disabled} onclick={() => { open = true; dialog.showModal(); }}>Group edit</button>
<dialog class="group" aria-label="Group edit" bind:this={dialog} onclose={() => open = false}>
  <h2>Group edit</h2>
  <div class="segment" role="group" aria-label="Operation">
    {#each ["Lightness", "Chroma", "Hue", "Map to sRGB", "Reset", "Add step"] as option (option)}
      <button aria-pressed={option === action} onclick={() => action = option}>{option}</button>
    {/each}
  </div>
  {#if insert}
    <p>Interpolate a new step in {space.toUpperCase()} for every row in both themes.</p>
    <label>Step number <input type="number" bind:value={number} /></label>
  {:else}
    <p>
      {#if action === "Map to sRGB"}Replace out-of-gamut points with the displayed colors.
      {:else if action === "Reset"}Restore the Stylos palette values.
      {:else}Copy {space.toUpperCase()} {action.toLowerCase()} from {path}. Other channels keep their values.{/if}
    </p>
    <div class="segment" role="group" aria-label="Apply to">
      {#each ["Step","Row","Palette"] as item (item)}
        <button aria-pressed={item === target} onclick={() => target = item}>{item} {item === "Step" ? step : item === "Row" ? hue : ""}</button>
      {/each}
    </div>
    <p>{modes.join(" + ")} · Black and white are excluded.</p>
  {/if}
  {#if plan?.error}
    <p role="alert" class="warning">{plan.error}</p>
  {:else if plan}
    <details>
      <summary>{plan.changed.length} changes · {plan.limited.length} limited · {plan.outOfGamut.length} outside sRGB</summary>
      {#each plan.changed as key (key)}
        {@const [theme, cell] = key.split(":")}
        <div class="line"><span>{key} {plan.limited.includes(key) ? "· limited" : ""} {plan.outOfGamut.includes(key) ? "· mapped" : ""}</span>
          <strong>{config.colors.palette[cell]?.[theme] ?? "New"} → {plan.configuration.colors.palette[cell][theme]}</strong></div>
      {/each}
    </details>
  {/if}
  <div class="line end">
    <button class="plain" onclick={() => dialog.close()}>Cancel</button>
    <Button size="small" labelText="Apply group edit" state={disabled || !plan?.changed?.length ? "disabled" : "default"} onclick={accept} />
  </div>
</dialog>

<style>
  dialog.group { width: min(660px,94vw) }
  .group > * { margin: 0 0 16px }
  .segment { width: fit-content; flex-wrap: wrap }
  details { max-height: 32vh; overflow: auto; font-size: 14px }
  summary { cursor: pointer; margin-bottom: 10px }
</style>

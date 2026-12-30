<script>
  import { projectColor, rgbFromHex, relativeLuminance } from "@stylos/engine";
  import ChannelField from "./ChannelField.svelte";
  import { channelEdit, channels, coordinate } from "./channel-edit.mjs";
  let { engine, drag, apply, colors, path, steps, mode, modes, select, space = $bindable(), locked } = $props();
  let row = $state(false);
  const [hue, step] = $derived(path.split("/"));
  const value = $derived(colors.palette[path][mode]);
  const ramp = $derived(steps.map(n => {
    const p = hue + "/" + n;
    const hex = colors.palette[p][mode];
    const original = coordinate(colors, mode, p, space);
    const ink = relativeLuminance(rgbFromHex(hex)) > Math.sqrt(0.0525) - 0.05 ? "black" : "white";
    return { step:n, hex, ink, lch:original.lch, inGamut: projectColor(original).inGamut };
  }));
  let gesture;
  function update(axis, index, number, direct) {
    gesture ??= channelEdit(engine, { space, mode, modes, hue, steps, row, locked, axis, index, direct });
    drag.input(gesture, number);
  }
  function finish() {
    drag.finish();
    gesture = undefined;
  }
  function cancel() {
    drag.cancel();
    gesture = undefined;
  }
  function changeHex(input) {
    const next = input.value.trim();
    apply(c => engine.editPalette(c, { kind: "edit", modes, target: { kind:"paths", paths:[path] },
      operation: { kind:"color", value:next } }).configuration);
    input.value = value.toUpperCase();
  }
</script>

<div class="line tools">
  <label class="hex">HEX<input aria-label="HEX" maxlength="7" value={value.toUpperCase()} onchange={e => changeHex(e.currentTarget)}
    onkeydown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} /></label>
  <div class="segment">
    {#each ["oklch", "cielch"] as model (model)}
      <button aria-pressed={model === space} onclick={() => space = model}>{model.toUpperCase()}</button>
    {/each}
  </div>
  <div class="segment">
    <button aria-pressed={!row} onclick={() => row = false}>Swatch</button>
    <button aria-pressed={row} onclick={() => row = true}>Whole row</button>
  </div>
</div>
{#each channels(space) as range, axis (range.name)}
  <ChannelField {range} {axis} {ramp} {space} selected={step} select={index => select(steps[index])}
    update={(index, number, direct) => update(axis, index, number, direct)} {finish} {cancel} />
{/each}
{#if !ramp[steps.indexOf(step)].inGamut}
  <p class="meta">Outside sRGB · {locked ? "Lower Chroma to return to the displayable area." : "The swatch shows a mapped preview."}</p>
{/if}

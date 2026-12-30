<script>
  import { projectColor, rgbFromHex, toCoordinate, relativeLuminance } from "@stylos/engine";
  import Scale from "./Scale.svelte";
  let { engine, drag, apply, colors, path, steps, mode, modes, select } = $props();
  let space = $state("oklch"), row = $state(false);
  const [hue, step] = $derived(path.split("/"));
  const value = $derived(colors.palette[path][mode]);
  const point = (c, p) => toCoordinate(c.coordinates[mode + ":" + p] ?? rgbFromHex(c.palette[p][mode]), space);
  const ramp = $derived(steps.map(n => {
    const p = hue + "/" + n;
    const hex = colors.palette[p][mode];
    const original = point(colors, p);
    const [Lightness, Chroma, Hue] = original.lch;
    const ink = relativeLuminance(rgbFromHex(hex)) > Math.sqrt(0.0525) - 0.05 ? "black" : "white";
    return { step:n, hex, ink, Lightness, Chroma, Hue, inGamut: projectColor(original).inGamut };
  }));
  const channels = $derived([
    { name:"Lightness", max:100, step:0.5, precision:2 },
    { name:"Chroma", ...space === "oklch" ? { max:0.33, step:0.005, precision:3 } : { max:134, step:0.5, precision:2 } },
    { name:"Hue", max:360, step:0.5, precision:2 },
  ]);

  function adjust(c, { i, index, number }) {
    const source = hue + "/" + steps[index];
    const target = row ? { kind: "rows", hues: [hue] } : { kind: "paths", paths: [source] };
    const operation = { kind: row ? "shift" : "set", channel: channels[i].name.toLowerCase(), space,
      value: row ? number - point(c.colors, source).lch[i] : number };
    return engine.editPalette(c, { kind: "edit", modes, target, operation }).configuration;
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
    {#each ["oklch", "cielch"] as model}
      <button aria-pressed={model === space} onclick={() => space = model}>{model.toUpperCase()}</button>
    {/each}
  </div>
  <div class="segment">
    <button aria-pressed={!row} onclick={() => row = false}>Swatch</button>
    <button aria-pressed={row} onclick={() => row = true}>Whole row</button>
  </div>
</div>
{#each channels as range, i}
  <section class="channel" aria-label={range.name}>
    <div class="line"><strong>{range.name}</strong><span class="meta">{range.name[0]}</span></div>
    <Scale colors={ramp} selected={steps.indexOf(step)} channel={range.name} {range} mode={space}
      onSelect={index => select(steps[index])}
      onColorChange={(index, number) => drag.input(adjust, {i, index, number})}
      onEditEnd={drag.finish} onCancel={drag.cancel} />
  </section>
{/each}
{#if !ramp[steps.indexOf(step)].inGamut}
  <p class="meta">Outside sRGB · The swatch shows a mapped preview.</p>
{/if}

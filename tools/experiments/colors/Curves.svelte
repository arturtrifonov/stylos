<script>
  import { projectColor, rgbFromHex, toCoordinate } from "@stylos/engine";
  let { engine, drag, apply, colors, path, steps, mode, modes, select } = $props();
  let space = $state("oklch"), row = $state(false);
  const channels = ["lightness", "chroma", "hue"];
  const limits = $derived([100, space === "oklch" ? 0.5 : 150, 360]);
  const [hue, step] = $derived(path.split("/"));
  const value = $derived(colors.palette[path][mode]);
  const point = (c, p) => toCoordinate(c.coordinates[mode + ":" + p] ?? rgbFromHex(c.palette[p][mode]), space);
  const ramp = $derived(steps.map(n => point(colors, hue + "/" + n)));
  const current = $derived(ramp[steps.indexOf(step)]);
  const x = i => 6 + i * 288 / (steps.length - 1);
  const y = (v, i) => 38 - v / limits[i] * 32;
  function gradient(i) {
    const stops = Array.from({ length: 19 }, (_, j) => {
      const lch = [...current.lch];
      lch[i] = limits[i] * j / 18;
      return projectColor({ space, lch }).hex;
    });
    return "linear-gradient(90deg, " + stops.join(",") + ")";
  }
  function adjust(c, { i, number }) {
    const target = row ? { kind: "rows", hues: [hue] } : { kind: "paths", paths: [path] };
    const operation = { kind: row ? "shift" : "set", channel: channels[i], space,
      value: row ? number - point(c.colors, path).lch[i] : number };
    return engine.editPalette(c, { kind: "edit", modes, target, operation }).configuration;
  }
  function changeHex(input) {
    const next = input.value.trim();
    apply(c => engine.editPalette(c, { kind: "edit", modes, target: { kind:"paths", paths:[path] },
      operation: { kind: "color", value: next } }).configuration);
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
</div>
<div class="line scope">
  <strong>Adjust</strong>
  <div class="segment">
    <button aria-pressed={!row} onclick={() => row = false}>Swatch</button>
    <button aria-pressed={row} onclick={() => row = true}>Whole row</button>
  </div>
</div>
{#each channels as channel, i}
  {@const precision = limits[i] < 1 ? 3 : 1}
  {@const number = Number(current.lch[i].toFixed(precision))}
  {@const points = ramp.map((p,j) => [x(j),y(p.lch[i],i)].join(",")).join(" ")}
  <div class="channel">
    <div class="line">
      <label for={channel}>{channel}</label>
      <input type="number" aria-label={channel + " value"} min="0" max={limits[i]} step={10 ** -precision} value={number}
        onchange={e => apply(c => adjust(c, { i, number: e.currentTarget.valueAsNumber }))} />
    </div>
    <div class="graph">
      <svg viewBox="0 0 300 44" preserveAspectRatio="none" aria-hidden="true">
        <polygon points={"6,44 " + points + " 294,44"} fill={value} fill-opacity=".08" />
        <polyline {points} fill="none" stroke={value} stroke-width="2" />
        {#each ramp as p, j}
          <circle cx={x(j)} cy={y(p.lch[i],i)} r={steps[j] === step ? 4.5 : 2.4}
            stroke={steps[j] === step ? "var(--ink)" : "#a7b3c5"} stroke-width={steps[j] === step ? 2 : 0.6}
            fill={colors.palette[hue + "/" + steps[j]][mode]} />
        {/each}
      </svg>
      {#each steps as n,j}
        <button style:left={x(j) / 3 + "%"} title={channel + " · " + n} aria-label={"Inspect " + channel + " at " + n}
          onclick={() => select(n)}></button>
      {/each}
    </div>
    <input id={channel} type="range" min="0" max={limits[i]} step={10 ** -precision} value={number}
      style:background={gradient(i)} oninput={e => drag.input(adjust, {i, number:e.currentTarget.valueAsNumber})}
      onchange={drag.finish} onpointercancel={drag.cancel} />
  </div>
{/each}
{#if !projectColor(current).inGamut}<p class="meta">Mapped to sRGB · Original coordinates kept</p>{/if}

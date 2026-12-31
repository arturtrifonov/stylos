<script>
  import Canvas from "./Canvas.svelte";

  let { ramp, axis, range, space, selected, select, update, finish, cancel } = $props();
  const height = 160;
  const width = $derived(ramp.length * 44);
  const number = value => Number(value.toFixed(range.precision));
  let drag;
  let typing = $state(-1);
  let draft = $state("");
  let field;

  function begin(event, index) {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    event.preventDefault();
    const track = event.currentTarget;
    track.focus({ preventScroll:true });
    track.setPointerCapture(event.pointerId);
    select(index);
    const box = field.getBoundingClientRect();
    const value = ramp[index].lch[axis];
    const y = box.bottom - value * box.height / range.max;
    // Keep the grab offset so pressing a handle never changes its value.
    const hit = Math.abs(event.clientY - y) <= 10;
    drag = { id:event.pointerId, index, box, offset:hit ? event.clientY - y : 0 };
    if (!hit) move(event);
  }
  function move(event) {
    if (event.pointerId !== drag?.id) return;
    const { box, index, offset } = drag;
    const raw = (box.bottom - event.clientY + offset) * range.max / box.height;
    const snapped = Math.round(raw / range.step) * range.step;
    update(index, number(Math.min(range.max, Math.max(0, snapped))));
  }
  function end(event, commit) {
    if (event.pointerId !== drag?.id) return;
    drag = undefined;
    if (commit) finish();
    else cancel();
  }
  function key(event, index) {
    if (event.key === "Escape") {
      drag = undefined;
      cancel();
      return;
    }
    const value = ramp[index].lch[axis];
    const amount = range.step * (event.shiftKey ? 10 : 1);
    const next = {
      ArrowUp:value + amount, ArrowRight:value + amount, ArrowDown:value - amount, ArrowLeft:value - amount,
      Home:0, End:range.max, PageUp:value + range.step * 10, PageDown:value - range.step * 10,
    }[event.key];
    if (next === undefined || drag) return;
    event.preventDefault();
    update(index, number(Math.max(0, Math.min(range.max, next))));
  }
  function enter(event, index) {
    select(index);
    typing = index;
    draft = event.currentTarget.value;
    event.currentTarget.select();
  }
  function edit(event, index) {
    draft = event.currentTarget.value;
    const value = event.currentTarget.valueAsNumber;
    if (Number.isFinite(value)) update(index, Math.min(range.max, Math.max(0, value)), true);
  }
  function leave() {
    if (typing < 0) return;
    if (draft === "") cancel();
    else finish();
    typing = -1;
  }
</script>

<section class="channel" aria-label={range.name} style:width={width + "px"}>
  <div class="line"><strong>{range.name}</strong><span class="meta">{range.name[0]}</span></div>
  <div class="values">
    {#each ramp as stop, index (stop.step)}
      <input type="number" aria-label={range.name + " value " + stop.step}
        min="0" max={range.max} step={range.step} style:background={stop.hex} style:color={stop.ink}
        value={typing === index ? draft : number(stop.lch[axis])}
        onfocus={event => enter(event, index)} oninput={event => edit(event, index)}
        onkeydown={event => {
          if (event.key === "Escape") { cancel(); typing = -1; }
          if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
        }} onblur={leave} />
    {/each}
  </div>
  <div class="field-area" bind:this={field}>
    {#key width}<Canvas {width} {height} {axis} {ramp} {space} max={range.max} />{/key}
    <div class="tracks">
      {#each ramp as stop, index (stop.step)}
        {@const value = stop.lch[axis]}
        <div class="channel-track" role="slider" aria-orientation="vertical" tabindex="0"
          title={range.name + " · " + stop.step + " · " + number(value)}
          aria-label={range.name + " slider " + stop.step} aria-valuemin="0"
          aria-valuemax={range.max} aria-valuenow={value} aria-valuetext={String(number(value))}
          class:active={stop.step === selected} style:--ink-color={stop.ink}
          onpointerdown={e => begin(e, index)} onpointermove={move} onpointerup={e => end(e, true)}
          onpointercancel={e => end(e, false)} onlostpointercapture={e => end(e, false)}
          onfocus={() => select(index)} onkeydown={e => key(e, index)} onkeyup={() => { if (!drag) finish(); }}
          onblur={() => { if (!drag) finish(); }}>
          <span class="handle" style:bottom={value * 100 / range.max + "%"}></span>
        </div>
      {/each}
    </div>
  </div>
</section>

<style>
  .values, .tracks { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0,1fr) }
  .values { border-radius: var(--stylos-radius-large) var(--stylos-radius-large) 0 0; overflow: hidden }
  .values input {
    width: 100%; padding: 0; border: 0; font-size: 11px; height: 32px;
    text-align: center; appearance: textfield; font-variant-numeric: tabular-nums;
  }
  .values input::-webkit-inner-spin-button, .values input::-webkit-outer-spin-button { appearance: none }
  .values input:focus { outline: 2px solid currentColor; outline-offset: -3px }
  .field-area { height: clamp(104px, calc((100dvh - 596px) / 3), 160px); position: relative; isolation: isolate }
  .tracks { position: absolute; inset: 0 }
  .channel-track { position: relative; cursor: ns-resize; touch-action: none; user-select: none }
  .channel-track:focus-visible { outline-offset: -2px }
  .channel-track.active::before, .channel-track:hover::before {
    content: ""; position: absolute; left: 50%; height: 100%; width: 1px;
    background: var(--ink-color); opacity: .48;
  }
  .handle {
    position: absolute; left: 50%; transform: translate(-50%,50%);
    width: 12px; height: 12px; background: var(--ink-color); border-radius: 50%;
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--ink) 25%, transparent); cursor: grab;
  }
  .active .handle, .channel-track:hover .handle {
    background: transparent; width: 16px; height: 16px; border: 4px solid var(--ink-color);
  }
  .channel-track:active, .channel-track:active .handle { cursor: grabbing }
</style>

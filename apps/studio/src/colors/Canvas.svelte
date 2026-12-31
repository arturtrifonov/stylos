<script>
  import { onDestroy } from "svelte";
  let { width, height, axis, ramp, space, max } = $props();
  let canvas, failed = $state(false), busy = $state(false);
  const worker = new Worker(new URL("./paint-worker.js", import.meta.url), { type: "module" });
  let active, queued;
  onDestroy(() => worker.terminate());

  // A handle moves along its own field. Only the other two fields need new pixels.
  const settings = $derived(JSON.stringify({
    width, height, mode: space, max, axis,
    colors: ramp.map(p => p.lch.map((v, i) => i === axis ? 0 : v)),
  }));
  function render(next) {
    if (active) {
      queued = next === active ? null : next;
      return;
    }
    active = next;
    busy = true;
    worker.postMessage(JSON.parse(next));
  }
  worker.onmessage = ({ data }) => {
    canvas.getContext("2d").putImageData(new ImageData(data, width, height), 0, 0);
    active = null;
    busy = false;
    if (queued) {
      const latest = queued;
      queued = null;
      render(latest);
    }
  };
  worker.onerror = () => { failed = true; busy = false; };
  $effect(() => render(settings));
</script>

<canvas bind:this={canvas} {width} {height} aria-hidden="true" data-rendering={busy}></canvas>
{#if failed}<p role="alert">Could not render the gamut.</p>{/if}

<style>
  canvas { width: 100%; height: 100%; display: block; background: var(--wash); border-radius: 0 0 var(--stylos-radius-large) var(--stylos-radius-large) }
</style>

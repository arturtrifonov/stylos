<script>
  // Adapted from Colors 2f93ba6, huetone/components/ColorGraph/Scale.svelte.
  // Keep the numeric strip, gamut canvas and one vertical handle per swatch.
  import Canvas from "./Canvas.svelte";

  let { colors, selected, channel, range, mode, onSelect, onColorChange, onEditEnd, onCancel } = $props();
  const width = $derived(Math.max(572, colors.length * 44));
  const height = 160;
  const sectionWidth = $derived(width / colors.length);

  function setColor(index, input) {
    if (input === "" || !Number.isFinite(Number(input))) return;
    onColorChange(index, Math.min(range.max, Math.max(0, Number(input))));
  }
  function focusValue(event, index) {
    onSelect(index);
    event.currentTarget.select();
  }
  function key(event) {
    if (event.key === "Escape") onCancel();
    if (event.key === "Escape" || event.key === "Enter") event.currentTarget.blur();
  }
</script>

{#if colors.length}
  <div class="scale" style:width="{width}px">
    <div class="values">
      {#each colors as color, index (index)}
        <input class="value" type="number" aria-label="{channel} value {color.step}"
          style:background-color={color.hex} style:--contrasting={color.ink}
          title={color[channel].toFixed(range.precision)} min="0" max={range.max} step={range.step}
          value={+color[channel].toFixed(range.precision)}
          onkeydown={key}
          onfocus={event => focusValue(event, index)} onblur={onEditEnd}
          oninput={event => setColor(index, event.currentTarget.value)} />
      {/each}
    </div>
    <div class="chart">
      <Canvas {width} {height} {channel} {colors} {mode} {range} />
      {#each colors as color, index (index)}
        {@const contrast = color.ink}
        <input class="knob" class:selected={index === selected} type="range" aria-label="{channel} slider {color.step}"
          min="0" max={range.max} step={range.step} value={color[channel]}
          style:--contrast={contrast} style:--knob={contrast}
          style:--canvas-height="{height}px" style:width="{height + 16}px" style:left="{sectionWidth * index + sectionWidth / 2}px"
          onpointerdown={() => onSelect(index)} onfocus={() => onSelect(index)}
          onpointercancel={onCancel} onchange={onEditEnd} onkeydown={key} onblur={onEditEnd}
          oninput={event => setColor(index, event.currentTarget.value)} />
      {/each}
    </div>
  </div>
{/if}

<style>
  .scale { display: flex; flex-direction: column; }
  .values { display: flex; overflow: hidden; border-radius: var(--stylos-radius-large) var(--stylos-radius-large) 0 0; }
  .value {
    flex: 1 0; min-width: 0; padding: 0; border: var(--stylos-border-width-thick) solid transparent; color: var(--contrasting);
    font-family: Georama, sans-serif; font-size: 11px; line-height: 28px; text-align: center;
    appearance: textfield;
  }
  .value:focus { outline: none; border-color: var(--contrasting); }
  .value::-webkit-outer-spin-button, .value::-webkit-inner-spin-button { appearance: none; margin: 0; }
  .chart { position: relative; display: flex; margin: 0; padding: 0; line-height: 0; }
  input.knob {
    --track: transparent;
    --thumb-border: 8px;
    --thumb-scale: 0.75;
    position: absolute; bottom: -8px; height: 1px; touch-action: none; margin: 0; padding: 0; border: 0;
    background-color: transparent; transform: translateX(0.5px) rotate(-90deg); transform-origin: bottom left; appearance: none;
  }
  .knob.selected { --track: var(--stylos-color-border-secondary); --thumb-border: 5px; --thumb-scale: 1; }
  .knob:focus { outline: none; }
  .knob::-webkit-slider-runnable-track {
    height: 1px; border: 0; background: linear-gradient(var(--track), var(--track)) center / var(--canvas-height) no-repeat;
  }
  .knob::-moz-range-track {
    height: 1px; border: 0; background: linear-gradient(var(--track), var(--track)) center / var(--canvas-height) no-repeat;
  }
  .knob::-webkit-slider-thumb {
    box-sizing: border-box; width: 15px; height: 15px; margin-top: -7px; border: var(--thumb-border) solid var(--knob, gray);
    border-radius: var(--stylos-radius-round); background: transparent; box-shadow: 0 0 2px 0 var(--contrast);
    transform: scale(var(--thumb-scale)); cursor: grab; transition: var(--stylos-motion-duration-micro) ease-in-out; appearance: none;
  }
  .knob::-moz-range-thumb {
    box-sizing: border-box; width: 15px; height: 15px; border: var(--thumb-border) solid var(--knob, gray);
    border-radius: var(--stylos-radius-round); background: transparent; box-shadow: 0 0 2px 0 var(--contrast);
    transform: scale(var(--thumb-scale)); cursor: grab; transition: var(--stylos-motion-duration-micro) ease-in-out;
  }
  .knob:focus-visible::-webkit-slider-thumb { outline: var(--stylos-border-width-thick) solid var(--stylos-color-border-primary); outline-offset: 2px; }
  .knob:focus-visible::-moz-range-thumb { outline: var(--stylos-border-width-thick) solid var(--stylos-color-border-primary); outline-offset: 2px; }
  .knob::-webkit-slider-thumb:active { cursor: grabbing; }
  .knob::-moz-range-thumb:active { cursor: grabbing; }
</style>

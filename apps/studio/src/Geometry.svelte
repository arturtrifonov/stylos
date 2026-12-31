<script>
  import { Switcher, SwitcherItem, ToggleLabel } from "@stylos/ui";
  import { cornerScales, iconScales, spacingShifts } from "@stylos/engine";
  import { anchor, sizeStep, iconScale, spacing, sizes, densities, toggle, radius, round, family, labels } from "./geometry.mjs";

  let { tool, definition, system, config, density, disabled, drag, onmode, onselect } = $props();
  const geometry = $derived(system.geometry);
  const current = $derived(geometry.byDensity[density]);
  const allSizes = $derived(definition.geometry.sizes);
  const available = $derived(definition.density.available.filter(mode => system.setting.densities.includes(mode)));
  const medium = $derived(geometry.sizes.indexOf("medium"));
  const radii = $derived(Object.keys(labels).map(name => system.foundations.radius[name].value));
  const manual = $derived(Array.isArray(config.corners?.scale));
  const scaleRows = {
    Object: "object/height", Element: "element/height", Primitive: "primitive/height",
    "Object icon": "object/icon", "Element icon": "element/icon",
  };
  const spaceRows = {
    "Button padding": "button/padding", "Button gap": "button/gap",
    "Field padding": "input/padding", "List padding": "dropdown/padding",
    "Item padding": "dropdown item/padding", "Cell padding": "table/padding",
  };
  const automatic = $derived(Math.min(cornerScales.length - 1, Math.round(radii[2])));
  const densityColumns = { Size: "height", Text: "text", Icon: "icon", Pad: "padding", Gap: "gap" };
  const signed = n => n > 0 ? "+" + n : String(n);
  function change(update, value) {
    if (disabled) return;
    drag.input(update, value);
    drag.finish();
  }
  function toggleSize(name) {
    const next = toggle(allSizes, geometry.sizes, name);
    change(sizes, next.length === allSizes.length ? undefined : next);
  }
  function setRadius(index, input) {
    if (!input.validity.valid) {
      input.value = radii[index];
      const limit = input.max ? "between " + input.min + " and " + input.max : "at least " + input.min;
      input.setCustomValidity("Enter a radius of " + limit + " px.");
      input.reportValidity();
      input.setCustomValidity("");
      return;
    }
    change(radius, radii.with(index, input.valueAsNumber));
  }
</script>

{#snippet range(title, update, values, value, isSpacing = false)}
  {#key update}
    <div class="line">
      <label for="setting">{title}</label>
      <output for="setting">{isSpacing ? (100 + 5 * value) + "%" : value + " px"}</output>
    </div>
    <input id="setting" type="range" min={values[0]} max={values.at(-1)} step={values[1] - values[0]}
      {value} {disabled} oninput={event => drag.input(update, event.currentTarget.valueAsNumber)}
      onchange={drag.finish} onpointercancel={drag.cancel} />
    <div class="ticks">
      {#each values as n (n)}
        <button {disabled} aria-label={isSpacing ? "Spacing " + signed(n) : n + " px"}
          aria-pressed={n === value} onclick={() => change(update, n)}>{isSpacing ? signed(n) : n}</button>
      {/each}
    </div>
  {/key}
{/snippet}

{#snippet measurements(rows, component = false)}
  <table class="numbers">
    <thead><tr><th scope="col">Pixels</th>
      {#each geometry.sizes as name}<th scope="col" class:primary={name === "medium"}>{labels[name]}</th>{/each}
    </tr></thead>
    <tbody>
      {#each Object.entries(rows) as [label, key]}
        <tr><th scope="row">{label}</th>
          {#each component ? current.components[key].values : current.rows[key] as px, index}
            <td class:primary={index === medium}>{px}</td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
{/snippet}

{#snippet switchRow(label, checked, action)}
  <ToggleLabel size="small" labelText={label} state={disabled ? "disabled" : "default"}
    bind:isChecked={() => checked ? "true" : "false", value => { if ((value === "true") !== checked) action(); }} />
{/snippet}

{#if tool === "Scale"}
  {@render range("Medium base size", anchor, definition.scale.anchors, config.scale.anchor)}
  <div class="choice line">
    <span>Size step</span>
    <Switcher size="small" accessibleName="Size step" state={disabled ? "disabled" : "default"}
      bind:value={() => config.scale.sizeStep, value => change(sizeStep, value)}>
      {#each definition.scale.sizeSteps as step (step)}
        <SwitcherItem value={step} labelText={step[0].toUpperCase() + step.slice(1)} />
      {/each}
    </Switcher>
  </div>
  <div class="choice">
    Available sizes
    <div class="segment" role="group" aria-label="Available sizes">
      {#each allSizes as name}
        <button disabled={disabled || name === "medium"} aria-pressed={geometry.sizes.includes(name)}
          onclick={() => toggleSize(name)}>{labels[name]}</button>
      {/each}
    </div>
  </div>
  <div class="choice">
    Icon scale
    <div class="segment" role="group" aria-label="Icon scale">
      {#each iconScales as factor}
        <button {disabled} aria-pressed={(config.scale.iconScale ?? 100) === factor}
          onclick={() => change(iconScale, factor)}>{factor + "%"}</button>
      {/each}
    </div>
  </div>
  <section class="measure">
    <div class="line"><h3>Size scale</h3><span class="meta">{density}</span></div>
    {@render measurements(scaleRows)}
  </section>
{:else if tool === "Density"}
  <div class="choice">
    Available modes
    <div class="segment" role="group" aria-label="Available modes">
      {#each definition.density.available as mode}
        <button disabled={disabled || mode === definition.density.required} aria-pressed={available.includes(mode)}
          aria-label={"Include " + mode} onclick={() => change(densities, toggle(definition.density.available, available, mode))}>{mode}</button>
      {/each}
    </div>
  </div>
  <p class="hint">Regular is always included. Choose which other modes ship with this project.</p>
  <section class="measure">
    <div class="line"><h3>Medium button</h3><span class="meta">Pixels</span></div>
    <div class="modes" role="group" aria-label="Preview density">
      <div class="mode"><span>Mode</span>{#each Object.keys(densityColumns) as title}<span>{title}</span>{/each}</div>
      {#each available as mode}
        <button class="mode" aria-label={"Preview " + mode} aria-describedby={"metrics-" + mode} aria-pressed={density === mode} onclick={() => onmode(mode)}>
          <span>{mode}</span>
          <span class="metrics" id={"metrics-" + mode}>
            {#each Object.entries(densityColumns) as [title, key]}
              <span><span class="visually-hidden">{title} </span>{geometry.byDensity[mode].components["button/" + key].values[medium]}</span>
            {/each}
          </span>
        </button>
      {/each}
    </div>
    <p class="hint">Choose a row to preview its density without changing the draft.</p>
  </section>
{:else if tool === "Spacing"}
  {@render range("Padding and gaps", spacing, spacingShifts, config.scale.spacing ?? 0, true)}
  <p class="hint">Each step moves both by 5%. Small distances can round to the same pixel.</p>
  <section class="measure">
    <div class="line"><h3>Component spacing</h3><span class="meta">{density}</span></div>
    {@render measurements(spaceRows, true)}
  </section>
  <details class="measure">
    <summary>Spacing scale</summary>
    <div class="distances">
      {#each definition.geometry.space.names as name}
        {@const px = current.spaces[name]}
        <div><span>{name}</span><i style:width={px + "px"}></i><strong>{px} px</strong></div>
      {/each}
    </div>
  </details>
{:else if tool === "Corners"}
  {#if !manual}
    {@render range("Medium radius", radius, Object.keys(cornerScales).map(Number), radii[2])}
  {/if}
  <section class="choice">
    <div class="line">
      <h3>Corner radii</h3>
      <button class="link" {disabled} onclick={() => change(radius, manual ? automatic : [...radii])}>
        {manual ? "Use automatic scale" : "Edit individually"}
      </button>
    </div>
    <div class="measurements">
      {#each Object.values(labels) as label, i}
        <div class:middle={i === 2}>
          <span>{label}</span>
          <i style:--size="34px" style:--curve={radii[i] + "px"}></i>
          {#if manual}
            <input type="number" step="any" min={radii[i - 1] ?? 0} max={radii[i + 1]} required
              aria-label={label + " radius"} value={radii[i]} {disabled}
              onkeydown={event => {
                if (event.key === "Escape") event.currentTarget.value = radii[i];
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              onchange={event => setRadius(i, event.currentTarget)} />
          {:else}
            <strong>{radii[i]}<small> px</small></strong>
          {/if}
        </div>
      {/each}
    </div>
    {#if manual}<p class="hint">Enter pixels in ascending order. Equal values are allowed. Automatic will rebuild the scale from M = {automatic} px.</p>{/if}
  </section>
  <section class="measure">
    {@render switchRow("Round by default", system.corners.round, () => change(round, !system.corners.round))}
    <p class="hint">Linked families follow this setting. Lists keep their own radii.</p>
    {#each Object.entries(system.families) as [name, setting]}
      <button class="summary" onclick={() => onselect(name)}>{name}<span class="spacer"></span>
        <span class="meta">{setting.corners === "inherit" ? "Linked" : "Override"} · {setting.radius === setting.roundSource ? "Round on" : "Round off"}</span>
        <span aria-hidden="true">→</span>
      </button>
    {/each}
  </section>
{:else}
  {@const setting = system.families[tool]}
  {@const rounded = setting.radius === setting.roundSource}
  <p class="hint members">{Object.keys(definition.families[tool].members).join(" · ")}</p>
  <section class="measure">
    {@render switchRow("Round", rounded, () => change(family(tool, "corners"), rounded ? "scale" : "round"))}
    <div class="line hint">
      {setting.corners === "inherit" ? "Linked to project" : "Family override"}
      {#if setting.corners !== "inherit"}
        <button class="link" {disabled} onclick={() => change(family(tool, "corners"), undefined)}>Reset to project</button>
      {/if}
    </div>
  </section>
  {#if setting.shadow}
    <section class="measure">
      {@render switchRow("Shadow", setting.shadow !== "off",
        () => change(family(tool, "shadow"), setting.shadow === "off" ? undefined : "off"))}
      <p class="hint">Use the default shadows for this family. Focus stays visible either way.</p>
    </section>
  {/if}
  <section class="measure">
    <button class="link" onclick={() => onselect("Corners")}>Project corners →</button>
    <p class="hint">{tool === "Tag" ? "Find both tags below the size matrix in Components." : "Open Components in the preview to compare available sizes."}</p>
  </section>
{/if}

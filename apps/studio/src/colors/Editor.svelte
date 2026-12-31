<script>
  import { untrack } from "svelte";
  import { Button, Icon, ToggleLabel } from "@stylos/ui";
  import { contrastPair, inMode } from "@stylos/engine";
  import Roles from "./Roles.svelte";
  import Curves from "./Curves.svelte";
  import Import from "./Import.svelte";
  import Group from "./Group.svelte";
  import Checks from "./Checks.svelte";
  import "./colors.css";

  let { definition, engine, edits, drag, config, system, published, mode, controls, view,
    disabled = false, preview = $bindable() } = $props();
  const initial = untrack(() => ({ ...view }));
  const tabs = ["Palette", "Semantic", "Special"];
  const tones = ["base", "primary", "info", "success", "warning", "danger"];
  let impact = $state(""), exceptions = $state("");
  let picker, choosing = $state("primary"), disabledOnly = $state(false);
  const title = name => name[0].toUpperCase() + name.slice(1);
  const label = path => path.split("/").map(title).join(" ");
  let tab = $state(initial.tab ?? tabs[0]), both = $state(false);
  let space = $state(initial.space ?? "oklch"), locked = $state(initial.locked ?? false);
  let picked = $state(initial.picked ?? "indigo"), selectedStep = $state(initial.step ?? "700");
  let slot = $state(initial.slot ?? "text/primary"), template = $state(initial.template ?? "surface/bold/special/{hue}/default");
  let dialog, newRow = $state("brand");
  const colors = $derived(config.colors);
  const modes = $derived(both ? ["light", "dark"] : [mode]);
  const palette = $derived(tab === "Palette"), special = $derived(tab === "Special");
  const steps = $derived(Object.keys(colors.palette).filter(p => p.startsWith("indigo/")).map(p => p.split("/")[1]).sort((a,b) => a-b));
  const step = $derived(steps.includes(selectedStep) ? selectedStep : "700");
  const hues = $derived.by(() => {
    const rows = Object.keys(colors.palette).filter(p => p.endsWith("/700")).map(p => p.split("/")[0]);
    const neutral = ["slate", "gray", "zinc", "neutral", "stone"];
    const wheel = rows.filter(h => !neutral.includes(h) && definition.colors.palette[h + "/700"]);
    const added = rows.filter(h => !definition.colors.palette[h + "/700"]);
    const start = wheel.indexOf("indigo");
    return [...added.reverse(), ...wheel.slice(start), ...wheel.slice(0, start), ...neutral];
  });
  const hue = $derived(hues.includes(picked) ? picked : "indigo");
  const rowOf = key => inMode(colors.tones[key], mode);
  const assigned = $derived(tones.filter(key => rowOf(key) === hue));
  const hex = (h, s) => colors.palette[h + "/" + s][mode];
  const role = path => (path === "focus/primary" ? system.semantics.focus : system.semantics.roles[path])[mode];
  const templates = $derived(Object.keys(colors.specialScale));
  const target = $derived(special ? template : slot);
  const rolePath = $derived(target.replace("{hue}", hue));
  const cell = $derived(role(rolePath));
  const source = $derived(cell.ref.slice(8));
  const [sourceHue, sourceStep] = $derived(source.split("/"));
  const path = $derived(palette ? hue + "/" + step : source);
  const swatch = $derived(palette ? colors.palette[path][mode] : cell.value);
  const readable = $derived(contrastPair(system, mode, {
    foreground: "#ffffff", background: swatch, use: "text",
  }).ratio >= Math.sqrt(21) ? "white" : "black");
  const textRole = $derived(!palette && rolePath.startsWith("text/"));
  const comparisons = $derived(["#ffffff", "#000000"].map(ink => contrastPair(system, mode, {
    foreground: textRole ? rolePath : ink,
    background: textRole ? ink : swatch,
    use: "text",
  })));
  const owningTone = $derived(special ? definition.rules.baseTemplates.includes(template) ? "base" : null
    : slot === "focus/primary" ? "primary" : definition.rules.roles[slot].tone);
  const roleName = p => p.split("/").filter(part => !["special", "{hue}"].includes(part)).map(title).join(" · ");
  const fixed = $derived(!special && cell.binding.startsWith("palette/"));
  const stepRow = $derived(owningTone ? rowOf(owningTone) : hue);
  const preset = $derived.by(() => {
    if (palette || !modes.some(m => {
      const pair = target === "focus/primary" ? colors.focus : special ? colors.specialScale[target] : colors.roles[target];
      return pair[m] !== "inherit" || (colors.opacity[target] && colors.opacity[target][m] !== "inherit");
    })) return null;
    const reset = engine.editSemantics(config, { kind:"reset", paths:[target], modes:[mode] });
    const defaults = engine.resolve(reset.configuration).semantics;
    return (target === "focus/primary" ? defaults.focus : defaults.roles[rolePath])[mode].ref.slice(8);
  });
  const surface = $derived(slot.startsWith("surface/"));
  const heading = $derived(surface ? "Surface · " + title(slot.split("/")[1]) : title(slot.split("/")[0]));
  const detail = $derived(slot.split("/").slice(surface ? 2 : 1).map(title).join(" · "));
  const disabledRole = $derived(tab === "Semantic" && slot.endsWith("/disabled"));
  function disabledRatio(background) {
    return contrastPair(system, mode, { foreground: "text/disabled", background, use: "info" }).ratio;
  }
  function choose(key) {
    if (disabled) return;
    choosing = key;
    if (key) {
      const query = engine.queries(system);
      const uses = modes.flatMap(m => query.dependents(m + "/tone/" + key).nodes);
      impact = [...new Set(uses.map(node => node.component).filter(Boolean))].join(", ");
      exceptions = modes.flatMap(m => {
        const paths = Object.keys(definition.rules.roles).filter(path =>
          definition.rules.roles[path].tone === key && colors.roles[path][m].startsWith("palette/"));
        if (key === "primary" && colors.focus[m].startsWith("palette/")) paths.push("focus/primary");
        return paths.length ? [title(m) + " · " + paths.join(", ")] : [];
      }).join(" / ");
    }
    picker.showModal();
  }
  function fromPalette() {
    disabledOnly = false;
    slot = "text/" + (assigned[0] ?? "primary");
    go("Semantic");
    if (!assigned.length) choose("primary");
  }

  function go(next) {
    preview = false;
    tab = next;
  }
  function apply(update) {
    if (disabled) return false;
    drag.input(update);
    drag.finish();
    return !edits.snapshot().previewError;
  }
  function add() {
    const name = newRow.trim().toLowerCase();
    if (apply(c => engine.editPalette(c, { kind: "addHue", hue: name, from: hue }).configuration)) {
      picked = name;
      dialog.close();
    }
  }
  function semantic(edit) {
    return apply(c => engine.editSemantics(c, { ...edit, modes }).configuration);
  }
  function assign(next) {
    if (semantic({ kind: "tone", tone: choosing, hue: next })) picker.close();
  }
  function bind(binding) {
    if (semantic({ kind: "bind", paths: [target], binding }) && picker.open) picker.close();
  }
  function useStep(n) {
    if (!both && !fixed && sourceStep === n) return;
    bind(owningTone ? "tone/" + n : "palette/{hue}/" + n);
  }
  function showSource() {
    picked = sourceHue;
    selectedStep = sourceStep;
    go("Palette");
  }
  $effect(() => {
    Object.assign(view, { tab, space, locked, picked, step, slot, template });
  });
</script>

<nav class="bar" aria-label="Colors">
  {#each tabs as item (item)}
    <button class="tab" aria-pressed={item === tab} class:chosen={item === tab} onclick={() => go(item)}>{item}</button>
  {/each}
  <span class="spacer"></span>
  <Import {config} {engine} {definition} {apply} {disabled} />
  <Checks {system} {published} {definition} {edits} {disabled} />
  {@render controls()}
  <button class="plain toggle-preview" aria-pressed={preview} onclick={() => preview = !preview}>
    <Icon name={preview ? "close_fullscreen" : "open_in_full"} />{preview ? "Back to colors" : "Preview"}
  </button>
</nav>
{#if $edits.previewError}<div role="alert" class="notice">{$edits.previewError}<button onclick={drag.cancel}>Dismiss</button></div>{/if}
{#if !preview}
  <section class="sheet" class:palette data-theme={mode}>
    {#if palette}
      <div class="line heading">
        <h2>Color palette</h2><span class="meta">{hues.length} rows · {steps.length} steps</span>
        <span class="spacer"></span>
        <Group {engine} {config} {path} {space} {modes} {apply} {disabled} select={n => selectedStep = n} />
        <Button size="small" labelText="Add row" hasLeadingIcon state={disabled ? "disabled" : "default"}
          onclick={() => { newRow = hues.includes("brand") ? "" : "brand"; dialog.showModal(); }}>
          {#snippet leadingIcon()}<Icon name="add" />{/snippet}
        </Button>
      </div>
    {:else if special}
      <div class="line heading"><h2>Special colors</h2><span class="meta">One template per column · {hues.length} rows</span></div>
    {/if}
    {#if palette || special}
      {@const columns = palette ? steps : templates}
      <div class="matrix" style:--count={columns.length} class:special>
        {#if special}
          <span></span><b>Bold</b><b>Subtle</b><b class="other">Other</b>
        {/if}
        <span class="axis">Palette row</span>
        {#each columns as col (col)}
          <span class="axis" class:highlight={palette ? step === col : template === col}>
            {palette ? col : title(col.startsWith("surface") ? col.split("/").at(-1) : col.split("/")[0].replace("background","BG"))}
          </span>
        {/each}
        {#each hues as row (row)}
          <button class="rowname" class:highlight={hue === row} onclick={() => picked = row}>{title(row)}</button>
          {#each columns as col (col)}
            {@const selected = hue === row && (palette ? step === col : template === col)}
            {@const value = palette ? hex(row, col) : role(col.replace("{hue}", row)).value}
            {@const name = title(row) + " " + (palette ? col : roleName(col))}
            <button class="tile" aria-label={name} title={name + " · " + value} aria-pressed={selected}
              style:background={value} onclick={() => { picked = row; if (palette) selectedStep = col; else template = col; }}>
              {#if selected}<span class="dot"></span>{/if}
            </button>
          {/each}
        {/each}
      </div>
    {:else}
      <Roles {disabled} {tones} {steps} {rowOf} {hex} {role} {title} {label} {slot} {choose} {disabledRatio}
        select={item => slot = item} bind:disabledOnly />
    {/if}
  </section>
{/if}

<aside class:palette>
  {#if disabled}<p class="readonly">Read only</p>{/if}
  <div class="line">
    <h2>{palette ? label(path) : special ? "Shared template" : heading}</h2>
    {#if palette}
      <span class="spacer"></span>
      <ToggleLabel labelText="Limit to sRGB" size="small"
        bind:isChecked={() => locked ? "true" : "false", value => locked = value === "true"} />
    {/if}
    <label class="both"><input {disabled} type="checkbox" bind:checked={both} /> Edit both themes</label>
  </div>
  {#if special}<p class="meta">{roleName(target)}</p>
  {:else if !palette}<p class="selected-role">{detail}</p>{/if}
  <div class="swatch" style:background={swatch} style:color={readable}>
    <span>Aa</span><strong>{swatch.toUpperCase()}</strong>
  </div>
  {#if palette}
    <div inert={disabled}>
      <Curves {locked} bind:space {engine} {drag} {apply} {colors} {path} {steps} {mode} {modes} select={n => selectedStep = n} />
    </div>
  {:else}
    <div class="line field">
      <strong>{fixed ? "Fixed swatch" : "Color"}</strong>
      <button class="plain" disabled={sourceHue === "mono"} onclick={showSource}>{label(source)} <Icon name="arrow_forward" /></button>
    </div>
    {#if fixed}
      <p class="help">This role uses {label(source)} even when the tone changes.</p>
    {:else if special}
      <p class="help">This step applies to all {hues.length} palette rows. {owningTone ? "Disabled uses Base." : ""}</p>
    {:else if owningTone}
      <p class="help">{title(owningTone)} → {title(stepRow)} · {cell.binding === "inherit" ? "Stylos step" : "Your step"} {sourceStep}</p>
    {:else}
      <p class="help">This color is independent of the tone palette.</p>
    {/if}
    {#if owningTone || special}
      <div class="line field"><strong>{owningTone ? title(owningTone) + " · " + title(stepRow) : title(stepRow)} steps</strong></div>
      <div class="steps">
        {#each steps as n (n)}
          <button {disabled} title={"Use " + (owningTone ?? "each row") + " at " + n} aria-pressed={!fixed && sourceStep === n && sourceHue === stepRow}
            onclick={() => useStep(n)}><i style:background={hex(stepRow, n)}></i>{n}</button>
        {/each}
      </div>
    {/if}
    {#if !special}
      <button {disabled} class="plain custom-color" onclick={() => choose(null)}><Icon name="edit" />{fixed ? "Change swatch" : "Choose directly from palette"}</button>
    {/if}
    {#if colors.opacity[target]}
      <label class="line field">Opacity (%)
        <input type="number" min="0" max="100" step="1" {disabled} value={Number((cell.alpha * 100).toFixed(2))}
          onchange={event => {
            const input = event.currentTarget;
            if (input.value && input.validity.valid) semantic({kind:"opacity", paths:[target], value:input.valueAsNumber / 100});
            input.value = String(Number((cell.alpha * 100).toFixed(2)));
          }} />
      </label>
    {/if}
    {#if preset}
      <button {disabled} class="plain reset-role" onclick={() => semantic({kind:"reset", paths:[target]})}>
        <Icon name="refresh" />{both ? "Restore both themes" : "Restore " + label(preset)}{colors.opacity[target] ? " and opacity" : ""}
      </button>
    {/if}
  {/if}
  <section class="contrast">
    {#if disabledRole}
      <strong>Disabled text contrast</strong>
      {#if surface}
        <div class="line ratio">
          <span class="aa" style:background={swatch} style:color={role("text/disabled").value}>Aa</span>
          <h2>{disabledRatio(slot).toFixed(2)}:1</h2>
          <span class="spacer"></span><button class="plain" onclick={() => slot = "text/disabled"}>Edit text</button>
        </div>
      {:else}
        <p class="help">Compare this text on each disabled surface.</p>
      {/if}
      {#if !disabledOnly || preview}
        <button class="plain show-disabled" onclick={() => { preview = false; disabledOnly = true; }}>Show disabled colors</button>
      {/if}
    {:else}
      {#if !palette}<strong>{textRole ? "Text on white and black" : "Text contrast"}</strong>{/if}
      {#each comparisons as pair, i (i)}
        {@const ink = i ? "#000000" : "#ffffff"}
        <div class="line ratio">
          <span class="aa" style:background={textRole ? ink : swatch} style:color={textRole ? swatch : ink}>Aa</span>
          <span class="meta">{textRole ? "On " : ""}{i ? "Black" : "White"}</span>
          <strong>{(Math.floor(pair.ratio * 100) / 100).toFixed(2)}:1</strong><span class="spacer"></span>
          {#each pair.checks as check (check.level)}
            <span class="grade" class:pass={check.status === "pass"}>{check.status === "pass" ? "✓" : "×"} {check.level.toUpperCase()}</span>
          {/each}
        </div>
      {/each}
      {#if !palette && cell.alpha !== 1}<p class="meta">Opaque swatch only · actual contrast needs a background</p>{/if}
    {/if}
  </section>
  {#if palette}
    <button disabled={disabled && !assigned.length} class="line next" onclick={fromPalette}>
      {assigned.length ? "View " + title(assigned[0]) + " in Semantic" : "Assign " + title(hue) + " in Semantic"}<Icon name="arrow_forward" />
    </button>
  {/if}
</aside>

<dialog class="color-picker" bind:this={picker} aria-labelledby="picker-title" onclose={drag.cancel}>
  <div class="line">
    <h2 id="picker-title">{choosing ? "Palette row for " + title(choosing) : "Choose a palette swatch"}</h2>
    <button class="plain" onclick={() => picker.close()}>Cancel</button>
  </div>
  <p>{choosing ? "Applies to all roles following " + title(choosing) : roleName(slot) + " will keep this swatch when you change tones"} · {both ? "Both themes" : title(mode) + " theme"}</p>
  {#if $edits.previewError}<p class="warning">{$edits.previewError}</p>{/if}
  {#if choosing}
    {#if impact}<p>Known component uses · {impact}</p>{/if}
    {#if exceptions}<p>Fixed swatches keep their colors · {exceptions}</p>{/if}
    <div class="row-picker">
      {#each hues as row (row)}
        {@const current = rowOf(choosing) === row}
        <button aria-pressed={current} onclick={() => assign(row)}>
          <span>{title(row)}</span>
          <span class="strip">{#each steps as n (n)}<i style:background={hex(row, n)}></i>{/each}</span>
          {#if current}<b>✓</b>{/if}
        </button>
      {/each}
    </div>
  {:else}
    <div class="matrix" style:--count={steps.length}>
      <span></span>{#each steps as n (n)}<span class="axis">{n}</span>{/each}
      {#each hues as row (row)}
        <span class="rowname">{title(row)}</span>
        {#each steps as n (n)}
          <button class="tile" aria-label={title(row) + " " + n} aria-pressed={sourceHue === row && sourceStep === n}
            style:background={hex(row,n)} onclick={() => bind("palette/" + row + "/" + n)}></button>
        {/each}
      {/each}
    </div>
    <div class="line end">
      {#each ["white", "black"] as mono (mono)}
        <button class="plain" onclick={() => bind("palette/mono/" + mono)}>{title(mono)}</button>
      {/each}
    </div>
  {/if}
</dialog>

<dialog bind:this={dialog} onclose={drag.cancel}>
  <form onsubmit={e => { e.preventDefault(); add(); }}>
    <h2>Add palette row</h2>
    <p>Start with a copy of {title(hue)} in both themes. Assign the new row in Semantic when you're ready.</p>
    <label>Row name<input required pattern="[a-zA-Z][a-zA-Z0-9\-]*" bind:value={newRow} /></label>
    {#if $edits.previewError}<p class="warning">{$edits.previewError}</p>{/if}
    <div class="line end"><button class="plain" type="button" onclick={() => dialog.close()}>Cancel</button><Button size="small" type="submit" labelText="Add row" /></div>
  </form>
</dialog>

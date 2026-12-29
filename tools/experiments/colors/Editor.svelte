<script>
  import { untrack } from "svelte";
  import { Icon } from "@stylos/ui";
  import { contrastPair, createEngine, inMode } from "@stylos/engine";
  import { session } from "../../../apps/studio/src/session.mjs";
  import { slider } from "../../../apps/studio/src/slider.mjs";
  import { renderProjectCss } from "../../lib/css-output.mjs";
  import Roles from "./Roles.svelte";
  import Curves from "./Curves.svelte";

  let { definition, configuration, cssMetadata } = $props();
  const engine = createEngine(untrack(() => definition));
  const edits = session({ id: "sample", version: 0, draft: untrack(() => ({ configuration, system: definition.system })) }, {
    validate: engine.resolve, backup: () => {},
    write: async row => ({
      id: row.projectId, version: row.version + 1,
      draft: { system: definition.system, configuration: row.configuration },
    }),
  });
  const drag = slider(edits);
  const tabs = ["Palette", "Semantic", "Special"];
  const tones = ["base", "primary", "info", "success", "warning", "danger"];
  let picker, choosing = $state("primary"), disabledOnly = $state(false);
  const title = name => name[0].toUpperCase() + name.slice(1);
  const label = path => path.split("/").map(title).join(" ");
  const currentTab = () => tabs.find(t => "#" + t.toLowerCase() === location.hash) ?? tabs[0];
  let tab = $state(currentTab()), mode = $state("light"), both = $state(false);
  let picked = $state("indigo"), step = $state("700");
  let slot = $state("text/primary"), template = $state("surface/bold/special/{hue}/default");
  let white = $state(true), preview = $state(false), frame = $state(), ready = $state(false);
  let scene = $state("Team"), dialog, newRow = $state("brand");
  const config = $derived($edits.configuration);
  const system = $derived(engine.resolve(config));
  const colors = $derived(config.colors);
  const modes = $derived(both ? ["light", "dark"] : [mode]);
  const palette = $derived(tab === "Palette"), special = $derived(tab === "Special");
  const steps = $derived(Object.keys(colors.palette).filter(p => p.startsWith("indigo/")).map(p => p.split("/")[1]));
  const hues = $derived.by(() => {
    const rows = Object.keys(colors.palette).filter(p => p.endsWith("/700")).map(p => p.split("/")[0]);
    const neutral = ["slate", "gray", "zinc", "neutral", "stone"];
    const wheel = rows.filter(h => !neutral.includes(h) && configuration.colors.palette[h + "/700"]);
    const added = rows.filter(h => !configuration.colors.palette[h + "/700"]);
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
  const swatch = $derived(colors.palette[path][mode]);
  const readable = $derived(contrastPair(system, mode, {
    foreground: "#ffffff", background: swatch, use: "text",
  }).ratio >= Math.sqrt(21) ? "white" : "black");
  const pair = $derived(contrastPair(system, mode, {
    foreground: white ? "#ffffff" : "#000000", background: "palette/" + path, use: "text",
  }));
  const owningTone = $derived(special ? definition.rules.baseTemplates.includes(template) ? "base" : null
    : slot === "focus/primary" ? "primary" : definition.rules.roles[slot].tone);
  const roleName = p => p.split("/").filter(part => !["special", "{hue}"].includes(part)).map(title).join(" · ");
  const surface = $derived(slot.startsWith("surface/"));
  const heading = $derived(surface ? "Surface · " + title(slot.split("/")[1]) : title(slot.split("/")[0]));
  const detail = $derived(slot.split("/").slice(surface ? 2 : 1).map(title).join(" · "));
  const disabledRole = $derived(tab === "Semantic" && slot.endsWith("/disabled"));
  function disabledRatio(background) {
    return contrastPair(system, mode, { foreground: "text/disabled", background, use: "info" }).ratio;
  }
  function choose(key) {
    choosing = key;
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
    if (location.hash !== "#" + next.toLowerCase()) location.hash = next.toLowerCase();
  }
  function apply(update) {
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
    bind(owningTone ? "tone/" + n : "palette/{hue}/" + n);
  }
  function showSource() {
    picked = sourceHue;
    step = sourceStep;
    go("Palette");
  }
  $effect(() => {
    if (ready && preview) frame.contentDocument.dispatchEvent(new CustomEvent("studio-preview", {
      detail: { scene, density: "regular", theme: mode, sizes: [...system.geometry.sizes],
        css: renderProjectCss(system, cssMetadata) },
    }));
  });
</script>

<svelte:window onhashchange={() => go(currentTab())} />
<header class="top">
  <span class="brand" aria-label="Stylos" role="img"></span>
  <span class="divider"></span><span class="crumb">Foundations</span><span class="meta">/</span><strong>Colors</strong>
  <span class="spacer"></span>
  <span class="meta sample-label">Local prototype · Reload to reset</span>
  <span class="divider"></span>
  <button class="plain icon" aria-label="Undo" title="Undo" disabled={!$edits.canUndo} onclick={() => edits.undo()}><Icon name="undo" /></button>
  <button class="plain icon" aria-label="Redo" title="Redo" disabled={!$edits.canRedo} onclick={() => edits.redo()}><Icon name="redo" /></button>
</header>
<nav class="bar" aria-label="Colors">
  {#each tabs as item}
    <button class="tab" class:chosen={item === tab} onclick={() => go(item)}>{item}</button>
  {/each}
  <span class="spacer"></span>
  <div class="segment" role="group" aria-label="Theme">
    {#each ["light", "dark"] as theme}
      <button aria-pressed={mode === theme} onclick={() => mode = theme}><Icon name={theme + "_mode"} />{theme}</button>
    {/each}
  </div>
  <button class="plain toggle-preview" aria-pressed={preview} onclick={() => preview = !preview}>
    <Icon name={preview ? "close_fullscreen" : "open_in_full"} />{preview ? "Back to colors" : "Preview"}
  </button>
</nav>
{#if $edits.previewError}<div role="alert" class="notice">{$edits.previewError}<button onclick={drag.cancel}>Dismiss</button></div>{/if}
<div class="work">
  <main class:dark={mode === "dark"}>
    <div class="example" hidden={!preview}>
      <div class="line heading">
        <h2>Preview</h2>
        <div class="segment">
          {#each ["Team", "Components"] as item}
            <button aria-pressed={scene === item} onclick={() => scene = item}>{item}</button>
          {/each}
        </div>
      </div>
      <iframe title="Studio preview" bind:this={frame} src="./preview.html" onload={() => ready = true}></iframe>
    </div>
    {#if !preview}
      {#if palette}
        <div class="line heading">
          <h2>Color palette</h2><span class="meta">{hues.length} rows · {steps.length} steps</span>
          <span class="spacer"></span>
          <button class="primary" onclick={() => { newRow = hues.includes("brand") ? "" : "brand"; dialog.showModal(); }}>
            <Icon name="add" />Add row
          </button>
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
          {#each columns as col}
            <span class="axis" class:highlight={palette ? step === col : template === col}>
              {palette ? col : title(col.startsWith("surface") ? col.split("/").at(-1) : col.split("/")[0].replace("background","BG"))}
            </span>
          {/each}
          {#each hues as row}
            <button class="rowname" class:highlight={hue === row} onclick={() => picked = row}>{title(row)}</button>
            {#each columns as col}
              {@const selected = hue === row && (palette ? step === col : template === col)}
              {@const value = palette ? hex(row, col) : role(col.replace("{hue}", row)).value}
              {@const name = title(row) + " " + (palette ? col : roleName(col))}
              <button class="tile" aria-label={name} title={name + " · " + value} aria-pressed={selected}
                style:background={value} onclick={() => { picked = row; if (palette) step = col; else template = col; }}>
                {#if selected}<span class="dot"></span>{/if}
              </button>
            {/each}
          {/each}
        </div>
      {:else}
        <Roles {tones} {steps} {rowOf} {hex} {role} {title} {label} {slot} {choose} {disabledRatio}
          select={item => slot = item} bind:disabledOnly />
      {/if}
    {/if}
  </main>

  <aside>
    <div class="line">
      <h2>{palette ? label(path) : special ? "Shared template" : heading}</h2>
      <label class="both"><input type="checkbox" bind:checked={both} /> Edit both themes</label>
    </div>
    {#if special}<p class="meta">{roleName(target)}</p>
    {:else if !palette}<p class="selected-role">{detail}</p>{/if}
    <div class="swatch" style:background={swatch} style:color={readable}>
      <span>Aa</span><strong>{swatch.toUpperCase()}</strong>
    </div>
    {#if palette}
      <Curves {engine} {drag} {apply} {colors} {path} {steps} {mode} {modes} select={n => step = n} />
    {:else}
      <div class="line field"><strong>Source</strong>
        <button class="plain" disabled={sourceHue === "mono"} onclick={showSource}>{label(source)} <Icon name="arrow_forward" /></button>
      </div>
      {#if special}
        <p class="help">Changes apply to all {hues.length} rows and future rows. {owningTone ? "Disabled follows Base." : "Each row uses its own color."}</p>
      {:else}
        {#if slot.endsWith("/disabled")}
          <p class="help">{surface ? "Only this " + title(slot.split("/")[2]) + " surface changes." : "This text color is shared by all tones."}</p>
        {/if}
        {#if owningTone}
          <button class="tone-link" onclick={() => choose(owningTone)}>
            <span>{cell.binding.startsWith("palette/") ? "Default tone" : "Follows tone"}</span>
            <strong>{title(owningTone)} · {title(rowOf(owningTone))}</strong><Icon name="keyboard_arrow_down" />
          </button>
        {:else}
          <p class="help">This role has a fixed default.</p>
        {/if}
      {/if}
      <div class="line field">
        <strong>{cell.binding === "inherit" ? "Inherited" : cell.binding.startsWith("tone/") || special ? "Custom step" : "Pinned color"}</strong>
        <button class="plain" onclick={() => semantic({kind:"reset", paths:[target]})}><Icon name="refresh" />Reset</button>
      </div>
      {#if owningTone || special}
        {#if !special && cell.binding.startsWith("palette/")}
          <p class="meta">Choose a step below to follow {title(owningTone)} again.</p>
        {/if}
        <div class="steps">
          {#each steps as n}
            {@const row = owningTone ? rowOf(owningTone) : hue}
            <button title={"Follow " + (owningTone ?? "each row") + " at " + n} aria-pressed={sourceStep === n && sourceHue === row}
              onclick={() => useStep(n)}><i style:background={hex(row, n)}></i>{n}</button>
          {/each}
        </div>
      {/if}
      {#if !special}
        <div class="line field">
          {#if cell.binding.startsWith("palette/")}
            <strong>Pinned to</strong>
            <button class="plain pin" onclick={() => choose(null)}>{label(source)} · Change</button>
          {:else}
            <span>Keep this color if the tone changes</span>
            <button class="plain pin" onclick={() => bind(cell.ref)}>Pin</button>
          {/if}
        </div>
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
          <button class="plain pin" onclick={() => { preview = false; disabledOnly = true; }}>Show disabled colors</button>
        {/if}
      {:else}
        <div class="line">
          <strong>Text contrast</strong>
          <div class="segment">
            <button aria-pressed={white} onclick={() => white = true}>White</button>
            <button aria-pressed={!white} onclick={() => white = false}>Black</button>
          </div>
        </div>
        <div class="line ratio">
          <span class="aa" style:background={swatch} style:color={white ? "white" : "black"}>Aa</span>
          <h2>{pair.ratio.toFixed(2)}:1</h2><span class="spacer"></span>
          {#each pair.checks as check}
            <span class="grade" class:pass={check.status === "pass"}>{check.status === "pass" ? "✓" : "×"} {check.level.toUpperCase()}</span>
          {/each}
        </div>
        {#if !palette}<p class="meta">Sample text on the opaque palette swatch</p>{/if}
      {/if}
    </section>
    {#if palette}
      <button class="line next" onclick={fromPalette}>
        {assigned.length ? "View " + title(assigned[0]) + " in Semantic" : "Assign " + title(hue) + " in Semantic"}<Icon name="arrow_forward" />
      </button>
    {/if}
  </aside>
</div>

<dialog class="picker" bind:this={picker} aria-labelledby="picker-title" onclose={drag.cancel}>
  <div class="line">
    <h2 id="picker-title">{choosing ? "Palette row for " + title(choosing) : "Pin a color"}</h2>
    <button class="plain" onclick={() => picker.close()}>Cancel</button>
  </div>
  <p>{choosing ? "Applies to all roles following " + title(choosing) : "Only " + roleName(slot)} · {both ? "Both themes" : title(mode) + " theme"}</p>
  {#if $edits.previewError}<p class="warning">{$edits.previewError}</p>{/if}
  {#if choosing}
    <div class="row-picker">
      {#each hues as row}
        {@const current = rowOf(choosing) === row}
        <button aria-pressed={current} onclick={() => assign(row)}>
          <span>{title(row)}</span>
          <span class="strip">{#each steps as n}<i style:background={hex(row, n)}></i>{/each}</span>
          {#if current}<b>✓</b>{/if}
        </button>
      {/each}
    </div>
  {:else}
    <div class="matrix" style:--count={steps.length}>
      <span></span>{#each steps as n}<span class="axis">{n}</span>{/each}
      {#each hues as row}
        <span class="rowname">{title(row)}</span>
        {#each steps as n}
          <button class="tile" aria-label={title(row) + " " + n} aria-pressed={sourceHue === row && sourceStep === n}
            style:background={hex(row,n)} onclick={() => bind("palette/" + row + "/" + n)}></button>
        {/each}
      {/each}
    </div>
    <div class="line end">
      {#each ["white", "black"] as mono}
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
    <div class="line end"><button class="plain" type="button" onclick={() => dialog.close()}>Cancel</button><button class="primary">Add row</button></div>
  </form>
</dialog>

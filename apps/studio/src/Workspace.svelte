<script>
  import { Icon } from "@stylos/ui";
  import { untrack } from "svelte";
  import { backup } from "./client.mjs";
  import { radiusOf } from "./session.mjs";

  let { entry, tools, projects, brand } = $props();
  const session = untrack(() => entry.session);
  const view = $state(untrack(() => ({ ...entry.view })));
  let copies = $state.raw(untrack(() => entry.copies ?? []));
  let problem = $state("");
  let full = $state(false);
  let frame = $state();
  let ready = $state(false);
  let menu = $state(false);
  const project = $derived($session.project);
  const config = $derived($session.configuration);
  const system = $derived(tools.resolve(config));
  const css = $derived(tools.css(system));
  const scale = $derived(view.tool === "Scale");
  const values = $derived(scale ? tools.definition.scale.anchors : Array.from({ length: 13 }, (_, i) => i));
  const field = $derived(scale ? "anchor" : "radius");
  const value = $derived(scale ? config.scale.anchor : radiusOf(config));
  const labels = { "extra small": "XS", small: "S", medium: "M", large: "L", "extra large": "XL" };
  const names = $derived(scale ? system.geometry.sizes : Object.keys(labels));
  const measures = $derived(scale ? system.geometry.byDensity[view.density].rows["object/height"]
    : names.map(name => system.foundations.radius[name].value));
  const disabled = $derived(!!$session.conflict);

  $effect(() => {
    Object.assign(entry.view, view);
    if (ready) frame.contentWindow.postMessage({
      type: "preview", css, density: view.density, theme: view.theme, sizes: system.geometry.sizes,
      inputs: entry.inputs,
    }, location.origin);
  });

  function rememberInputs(event) {
    if (event.origin !== location.origin || event.source !== frame?.contentWindow) return;
    if (event.data?.type === "preview-inputs") entry.inputs = event.data.inputs;
  }

  function selectTool(name) {
    session.cancel();
    view.tool = name;
    full = false;
  }
  function keydown(event) {
    if (event.key === "Escape") {
      menu = false;
      full = false;
      session.cancel();
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) session.redo();
      else session.undo();
    }
  }
  function change(n) {
    session.preview(field, n);
    session.finish();
  }
  async function restore(row, use) {
    problem = "";
    try {
      if (use) await session.recover(row);
      else await backup(row.key, null);
      copies = copies.filter(item => item.key !== row.key);
      entry.copies = copies;
    } catch (reason) {
      problem = reason.message;
    }
  }
  const summary = config => config.scale.anchor + " px base · " + radiusOf(config) + " px radius";
</script>

<svelte:window onkeydown={keydown} onmessage={rememberInputs} />
<header class="top">
  {@render brand()}
  <span class="divider"></span>
  <div class="picker">
    <button class="plain" aria-expanded={menu} onclick={() => menu = !menu}>
      <strong>{project.name}</strong><Icon name="keyboard_arrow_down" />
    </button>
    {#if menu}
      <button class="scrim" aria-label="Close projects" onclick={() => menu = false}></button>
      <nav class="menu" aria-label="Projects">
        {#each projects as item (item.id)}
          <a href={"#/" + item.id} onclick={() => menu = false} class:selected={item.id === project.id}>
            {item.name}{#if item.id === project.id}<Icon name="check" />{/if}
          </a>
        {/each}
        <a href="#/"><Icon name="grid_view" />All projects</a>
      </nav>
    {/if}
  </div>
  <span class="section-title">Foundations</span>
  <span class="spacer"></span>
  <span class="meta release" title={project.draft.system.build}>Stylos {project.draft.system.version} · {project.draft.system.build.slice(0, 7)}</span>
  <div class="actions">
    <button class="plain icon" aria-label="Undo" title="Undo" disabled={!$session.canUndo || disabled} onclick={session.undo}><Icon name="undo" /></button>
    <button class="plain icon" aria-label="Redo" title="Redo" disabled={!$session.canRedo || disabled} onclick={session.redo}><Icon name="redo" /></button>
  </div>
</header>
<nav class="sub" aria-label="Foundations">
  {#each ["Scale", "Corners"] as name (name)}
    <button class:selected={name === view.tool} aria-pressed={name === view.tool} onclick={() => selectTool(name)}>{name}</button>
  {/each}
  <span class="spacer"></span>
  <span class="status" role="status" class:warning={disabled || $session.error}>
    <Icon name={$session.error || disabled ? "cloud_off" : "cloud_done"} />Draft · {$session.status}
  </span>
  <span class="divider"></span>
  <span class="meta">{project.publishedRevision ? "Published r" + project.publishedRevision : "Unpublished"}</span>
</nav>
{#if $session.error}
  <section class="notice" role="alert">
    {$session.error.status ? $session.error.message : "Server unreachable."} Your edits are still here.
    {#if $session.error.status === 401}<a href="./" target="_blank" rel="noopener">Sign in</a>{/if}
    <button class="plain" onclick={session.flush}>Retry</button>
  </section>
{/if}
{#if $session.conflict}
  <section class="notice" role="alert">
    <strong>Another tab saved changes</strong>
    <span>Server · {summary($session.conflict.draft.configuration)}</span>
    <span>Mine · {summary(config)}</span>
    <button class="plain" onclick={() => session.resolve(false)}>Use server draft</button>
    <button class="plain" onclick={() => session.resolve(true)}>Replace with mine</button>
  </section>
{/if}
{#if entry.copies === null || $session.backupFailed}
  <div class="notice" role="alert">Browser recovery unavailable. Keep this tab open until the draft is saved.</div>
{/if}
{#each copies as row (row.key)}
  <section class="notice">
    <strong>Local recovery copy</strong>
    <span>{summary(row.configuration)} · {new Date(row.time).toLocaleString()}</span>
    <button class="plain" disabled={$session.pending} onclick={() => restore(row, true)}>Recover</button>
    <button class="plain" onclick={() => restore(row, false)}>Dismiss</button>
  </section>
{/each}
{#if problem}<p class="notice" role="alert">{problem}</p>{/if}
<main class="desk" class:full>
  {#if !full}
    <aside>
      <h1>{view.tool}</h1>
      <div class="line">
        <label for="setting">{scale ? "Medium base size" : "Medium radius"}</label>
        <output for="setting">{value} px</output>
      </div>
      {#key field}
        <input id="setting" type="range" min={values[0]} max={values.at(-1)} step={values[1] - values[0]}
          value={Array.isArray(value) ? value[2] : value} {disabled}
          oninput={event => session.preview(field, event.currentTarget.valueAsNumber)}
          onchange={session.finish} onpointercancel={session.cancel} />
      {/key}
      <div class="ticks">
        {#each values as n (n)}
          <button {disabled} aria-label={n + " px"} aria-pressed={n === value} onclick={() => change(n)}>{n}</button>
        {/each}
      </div>
      <section class="measure">
        <div class="line">
          <h3>{scale ? "Object sizes" : "Corner radii"}</h3>
          <span class="meta">{scale ? view.density : "All levels"}</span>
        </div>
        <div class="measurements">
          {#each names as name, i (name)}
            <div class:middle={name === "medium"}>
              <span>{labels[name]}</span>
              <i style:--size={(scale ? Math.round(measures[i] * 0.62) : 30) + "px"}
                style:--curve={(scale ? 3 : measures[i]) + "px"}></i>
              <strong>{measures[i]}<small> px</small></strong>
            </div>
          {/each}
        </div>
      </section>
      <section class="measure">
        <h3>Draft settings</h3>
        {#each ["Scale", "Corners"] as key (key)}
          <button class="summary" class:selected={view.tool === key} onclick={() => selectTool(key)}>
            {key === "Scale" ? "Base size" : "Corner radius"}
            <span class="spacer"></span>
            {key === "Scale" ? config.scale.anchor : radiusOf(config)} px
            <Icon name="arrow_forward" />
          </button>
        {/each}
      </section>
    </aside>
  {/if}
  <section class="preview" aria-label="Component preview">
    <div class="line toolbar">
      <h3>Preview</h3>
      <span class="spacer"></span>
      <div class="segment">
        {#each system.setting.densities as mode (mode)}
          <button aria-pressed={view.density === mode} onclick={() => view.density = mode}>{mode}</button>
        {/each}
      </div>
      <div class="segment">
        {#each ["light", "dark"] as theme (theme)}
          <button aria-label={theme + " theme"} aria-pressed={view.theme === theme} onclick={() => view.theme = theme}>
            <Icon name={theme + "_mode"} />
          </button>
        {/each}
      </div>
      <button class="plain icon" aria-label={full ? "Minimize preview" : "Maximize preview"} onclick={() => full = !full}>
        <Icon name={full ? "close_fullscreen" : "open_in_full"} />
      </button>
    </div>
    <iframe title="Project components" src="./preview.html" bind:this={frame} onload={() => ready = true}></iframe>
  </section>
</main>

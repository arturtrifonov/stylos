<script>
  import { Button, ButtonIcon, Icon } from "@stylos/ui";
  import { onDestroy, tick, untrack } from "svelte";
  import { backup, request } from "./client.mjs";
  import { summary } from "./geometry.mjs";
  import Colors from "./colors/Editor.svelte";
  import Connect from "./Connect.svelte";
  import History from "./History.svelte";
  import Geometry from "./Geometry.svelte";
  import { slider } from "./slider.mjs";

  let { entry, tools, projects, brand } = $props();
  const session = untrack(() => entry.session);
  const view = $state(untrack(() => ({ ...entry.view })));
  let copies = $state.raw(untrack(() => entry.copies ?? []));
  let problem = $state("");
  let full = $state(false);
  let frame = $state();
  let ready = $state(0);
  let sent;
  const drag = slider(session);
  onDestroy(drag.cancel);
  let menu = $state(false);
  const project = $derived($session.project);
  let publication = $state.raw(untrack(() => entry.publication));
  let history = $state(false);
  let connect = $state();
  let timeline = $state();
  let selected = $state(null);
  let baseline = $state(null);
  let showBaseline = $state(false);
  let past = $state.raw(null);

  function acknowledge(result, restored) {
    session.acknowledge(result.project, restored);
    entry.publication = publication = result.publication;
    view.published = false;
  }
  async function openHistory(save = false) {
    drag.cancel();
    if (!history) {
      selected = null;
      baseline = project.publishedRevision ?? project.latestRevision;
      showBaseline = false;
      past = null;
      history = true;
    }
    full = false;
    if (save) {
      await tick();
      timeline.startSave();
    }
  }
  // Accepting a conflict from another tab may also advance Published.
  $effect(() => {
    const { id, publishedRevision } = project;
    if (!publishedRevision || publishedRevision === publication?.revision || $session.conflict) return;
    let active = true;
    request("projects/" + id).then(result => {
      if (active && result.publishedRevision === publishedRevision) entry.publication = publication = result.publication;
    }).catch(() => { if (active) problem = "Reload to see the latest publication."; });
    return () => { active = false; };
  });
  const published = $derived.by(() => {
    if (!publication || publication.revision !== project.publishedRevision) return null;
    const { system, configuration } = publication;
    if (system.build !== tools.definition.system.build) return null;
    try { return tools.resolve(configuration); }
    catch { return null; }
  });
  const comparing = $derived(!history && view.published && !!published && !$session.conflict);
  const config = $derived(history && past ? past : comparing ? publication.configuration : $session.configuration);
  const resolved = $derived(comparing ? published : tools.resolve(config));
  const system = $derived(resolved.system);
  const density = $derived(system.setting.densities.includes(view.density) ? view.density : "regular");
  const foundations = ["Scale", "Density", "Spacing", "Corners", "Colors"];
  const colors = $derived(!history && view.tool === "Colors");
  const colorView = $state(untrack(() => ({ ...entry.colors })));
  let preview = $state(false);
  $effect(() => { entry.colors = { ...colorView }; });
  const families = $derived(Object.keys(system.families));
  const inFamily = $derived(families.includes(view.tool));
  const disabled = $derived(history || comparing || !!$session.conflict);

  $effect(() => {
    // Removing a draft mode resets the selection. Comparing against a
    // publication without that mode only borrows its fallback temporarily.
    if (!history && !comparing && density !== view.density) view.density = density;
    Object.assign(entry.view, view);
    if (!ready) return;
    const initial = sent?.ready !== ready;
    const { css } = resolved;
    // Deliver in this rendering turn. contentDocument is available only for our same-origin frame.
    frame.contentDocument?.dispatchEvent(new CustomEvent("studio-preview", { detail: {
      scene: view.scene, density, theme: view.theme, sizes: [...system.geometry.sizes],
      css: initial || sent.css !== css ? css : undefined,
      inputs: initial ? entry.inputs : undefined,
    } }));
    sent = { ready, css };
  });

  function rememberInputs(event) {
    if (event.origin !== location.origin || event.source !== frame?.contentWindow) return;
    if (event.data?.type === "preview-inputs") entry.inputs = event.data.inputs;
  }

  function selectTool(name) {
    drag.cancel();
    history = false;
    if (inFamily) view.lastFamily = view.tool;
    else view.lastFoundation = view.tool;
    view.tool = name;
    preview = false;
    full = false;
  }
  function keydown(event) {
    if (document.querySelector("dialog[open]")) return;
    if (event.key === "Escape") {
      menu = false;
      full = false;
      drag.cancel();
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (disabled) return;
      drag.cancel();
      if (event.shiftKey) session.redo();
      else session.undo();
    }
  }
  async function restore(row, use) {
    problem = "";
    try {
      if (use) { view.published = false; await session.recover(row); }
      else await backup(row.key, null);
      copies = copies.filter(item => item.key !== row.key);
      entry.copies = copies;
    } catch (reason) {
      problem = reason.message;
    }
  }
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
  <nav class="areas" aria-label="Project settings">
    <button aria-pressed={!history && !inFamily} onclick={() => selectTool(inFamily ? view.lastFoundation ?? "Scale" : view.tool)}>Foundations</button>
    <button aria-pressed={!history && inFamily} onclick={() => selectTool(inFamily ? view.tool : view.lastFamily ?? families[0])}>Families</button>
    <button aria-pressed={history} onclick={() => openHistory()}>History</button>
    <button aria-haspopup="dialog" onclick={() => { drag.cancel(); connect.open(); }}>Connect</button>
  </nav>
  <span class="spacer"></span>
  <span class="meta release" title={project.draft.system.build}>Stylos {project.draft.system.version} · {project.draft.system.build.slice(0, 7)}</span>
  <div class="actions">
    <ButtonIcon size="small" variant="ghost" tone="base" accessibleName="Undo"
      state={!$session.canUndo || disabled ? "disabled" : "default"} onclick={() => { drag.cancel(); session.undo(); }}>
      {#snippet icon()}<Icon name="undo" />{/snippet}
    </ButtonIcon>
    <ButtonIcon size="small" variant="ghost" tone="base" accessibleName="Redo"
      state={!$session.canRedo || disabled ? "disabled" : "default"} onclick={() => { drag.cancel(); session.redo(); }}>
      {#snippet icon()}<Icon name="redo" />{/snippet}
    </ButtonIcon>
  </div>
  <div class="actions"><Button size="small" labelText="Save revision" state={$session.pending ? "disabled" : "default"} onclick={() => openHistory(true)} /></div>
</header>
<Connect bind:this={connect} {project} />
<nav class="sub" aria-label={history ? "Preview revision" : inFamily ? "Families" : "Foundations"}>
  {#if history}
    <strong>Preview</strong>
    <button class:selected={!showBaseline} aria-pressed={!showBaseline} onclick={() => showBaseline = false}>{selected ? "r" + selected : "Draft"}</button>
    {#if baseline}
      <button class:selected={showBaseline} aria-pressed={showBaseline} onclick={() => showBaseline = true}>
        {baseline === project.publishedRevision ? "Published " : ""}r{baseline}
      </button>
    {/if}
  {:else}
  {#each inFamily ? families : foundations as name (name)}
    <button class:selected={name === view.tool} aria-pressed={name === view.tool} onclick={() => selectTool(name)}>{name}</button>
  {/each}
  {/if}
  <span class="spacer"></span>
  <span class="status" role="status" class:warning={$session.conflict || $session.error}>
    <Icon name={$session.error || $session.conflict ? "cloud_off" : "cloud_done"} />Draft · {$session.status}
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
    <span>Mine · {summary($session.configuration)}</span>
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
{#snippet controls()}
  {#if published && !history}
    <div class="segment" role="group" aria-label="Compare styles">
      <button aria-pressed={!comparing} onclick={() => view.published = false}>Draft</button>
      <button aria-pressed={comparing} disabled={!!$session.conflict} onclick={() => { drag.cancel(); view.published = true; }}>Published r{publication.revision}</button>
    </div>
  {/if}
  <div class="segment">
    {#each ["light", "dark"] as theme (theme)}
      <button aria-label={theme + " theme"} aria-pressed={view.theme === theme} onclick={() => view.theme = theme}>
        <Icon name={theme + "_mode"} />
      </button>
    {/each}
  </div>
{/snippet}
<main class:history class:desk={!colors || full} class:full class:color-editor={colors && !full}>
  {#if history}
    <History bind:this={timeline} {tools} {session} {acknowledge} bind:selected bind:baseline bind:showBaseline bind:past />
  {:else if colors && !full}
    <Colors definition={tools.definition} engine={tools.engine} edits={session} {drag} {config} {system}
      {published} mode={view.theme} {controls} view={colorView} {disabled} bind:preview />
  {:else if !full}
    <aside>
      <h1>{view.tool}</h1>
      {#if comparing}
        <p class="readonly">Published r{project.publishedRevision} · Read only
          <button class="plain" onclick={() => view.published = false}>Edit draft</button>
        </p>
      {/if}
      <Geometry tool={view.tool} definition={tools.definition} {system} {config} {density}
        {disabled} {drag} onmode={mode => view.density = mode} onselect={selectTool} />
    </aside>
  {/if}
  <section class="preview" class:concealed={colors && !preview && !full} aria-label="Component preview">
    <div class="line toolbar">
      <div class="segment scenes" role="group" aria-label="Example">
        {#each ["Team", "Toolbar", "Components"] as scene (scene)}
          <button aria-pressed={view.scene === scene} onclick={() => view.scene = scene}>{scene}</button>
        {/each}
      </div>
      <span class="spacer"></span>
      <div class="segment">
        {#each system.setting.densities as mode (mode)}
          <button aria-pressed={density === mode} onclick={() => view.density = mode}>{mode}</button>
        {/each}
      </div>
      {#if !colors || full}{@render controls()}{/if}
      <ButtonIcon size="small" variant="ghost" tone="base"
        accessibleName={full ? "Minimize preview" : "Maximize preview"} onclick={() => full = !full}>
        {#snippet icon()}<Icon name={full ? "close_fullscreen" : "open_in_full"} />{/snippet}
      </ButtonIcon>
    </div>
    {#if publication?.revision === project.publishedRevision && !published}
      <p class="notice" role="alert">Cannot preview this publication with the current build.</p>
    {/if}
    {#if $session.previewError && (!colors || full)}
      <p class="notice" role="alert">Preview out of date. {$session.previewError}</p>
    {/if}
    <iframe title="Project components" src="./preview.html" bind:this={frame} onload={() => ready++}></iframe>
  </section>
</main>

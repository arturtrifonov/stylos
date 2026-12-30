<script>
  import { untrack } from "svelte";
  import { Icon } from "@stylos/ui";
  import { createEngine, defaultContrastPolicy } from "@stylos/engine";
  import { session } from "../../../apps/studio/src/session.mjs";
  import { slider } from "../../../apps/studio/src/slider.mjs";
  import { renderProjectCss } from "../../lib/css-output.mjs";
  import Editor from "../../../apps/studio/src/colors/Editor.svelte";

  let { definition, configuration, cssMetadata } = $props();
  const engine = createEngine(untrack(() => definition));
  const edits = session({ id: "sample", contrast: defaultContrastPolicy, version: 0, draft: untrack(() => ({ configuration, system: definition.system })) }, {
    validate: engine.resolve, backup: () => {},
    write: async row => ({
      id: row.projectId, version: row.version + 1, contrast: row.contrast,
      draft: { system: definition.system, configuration: row.configuration },
    }),
  });
  const drag = slider(edits);
  let mode = $state("light"), preview = $state(false), scene = $state("Team");
  let ready = $state(false), frame = $state();
  const config = $derived($edits.configuration);
  const system = $derived(engine.resolve(config));
  const view = $state({ tab: ["Palette","Semantic","Special"].find(t => "#" + t.toLowerCase() === location.hash) });
  $effect(() => {
    if (view.tab) location.hash = view.tab.toLowerCase();
  });
  $effect(() => {
    if (ready && preview && frame) frame.contentDocument?.dispatchEvent(new CustomEvent("studio-preview", {
      detail: { scene, density: "regular", theme: mode, sizes: [...system.geometry.sizes],
        css: renderProjectCss(system, cssMetadata) },
    }));
  });
</script>

<header class="top">
  <span class="brand" aria-label="Stylos" role="img"></span>
  <span class="divider"></span><span class="crumb">Foundations</span><span class="meta">/</span><strong>Colors</strong>
  <span class="spacer"></span>
  <span class="meta sample-label">Local prototype · Reload to reset</span>
  <span class="divider"></span>
  <button class="plain icon" aria-label="Undo" title="Undo" disabled={!$edits.canUndo} onclick={() => edits.undo()}><Icon name="undo" /></button>
  <button class="plain icon" aria-label="Redo" title="Redo" disabled={!$edits.canRedo} onclick={() => edits.redo()}><Icon name="redo" /></button>
</header>

{#snippet controls()}
  <div class="segment" role="group" aria-label="Theme">
    {#each ["light", "dark"] as theme (theme)}
      <button aria-pressed={mode === theme} onclick={() => mode = theme}><Icon name={theme + "_mode"} />{theme}</button>
    {/each}
  </div>
{/snippet}
<main class="color-editor">
  <Editor {edits} {drag} {config} {system} {definition} {engine} {mode} {controls} {view} bind:preview />
  {#if preview}
    <section class="preview">
      <div class="segment">
        {#each ["Team", "Components"] as item (item)}
          <button aria-pressed={scene === item} onclick={() => scene = item}>{item}</button>
        {/each}
      </div>
      <iframe title="Studio preview" bind:this={frame} src="./preview.html" onload={() => ready = true}></iframe>
    </section>
  {/if}
</main>

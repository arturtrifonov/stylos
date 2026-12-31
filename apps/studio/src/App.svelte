<script>
  import { onMount } from "svelte";
  import { SvelteMap } from "svelte/reactivity";
  import { Button, ButtonIcon, Icon, InputText } from "@stylos/ui";
  import "./icons.js";
  import { swatches } from "../sample.mjs";
  import { request, runtime, recoveries } from "./client.mjs";
  import Workspace from "./Workspace.svelte";

  const editorRevision = __EDITOR_REVISION__;
  const sessions = new SvelteMap();
  const snapshots = new SvelteMap();
  let tools = $state.raw();
  let projects = $state.raw([]);
  let active = $state.raw();
  let dialog = $state();
  let name = $state("");
  let description = $state("");
  let creating = $state(false);
  let error = $state("");
  let formError = $state("");
  let loading = $state(true);
  let route = 0;
  const source = $derived(projects.find(project => project.id === "stylos"));

  async function navigate() {
    const turn = ++route;
    const id = location.hash.slice(2);
    error = "";
    loading = true;
    active?.session.cancel();
    active = undefined;
    try {
      const [list, service] = await Promise.all([request("projects"), tools ?? runtime()]);
      if (turn !== route) return;
      tools = service;
      projects = list;
      if (!id) return;
      if (!projects.some(project => project.id === id)) throw new Error("Project not found.");
      const { publication, ...project } = await request("projects/" + id);
      if (turn !== route) return;
      let entry = sessions.get(id);
      // Following a newer draft replaces undo history but keeps the local example.
      const state = entry?.session.snapshot();
      if (!entry || (!state.pending && state.project.version < project.version)) {
        const session = tools.open(project);
        const copies = await recoveries(project).catch(() => null);
        if (turn !== route) return;
        entry = {
          session, copies, inputs: entry?.inputs,
          view: entry?.view ?? { tool: "Scale", density: "regular", theme: "light", scene: "Team", published: false },
        };
        session.subscribe(state => snapshots.set(id, state));
        sessions.set(id, entry);
      }
      entry.publication = publication;
      active = entry;
    } catch (reason) {
      if (turn === route) error = reason.message;
    } finally {
      if (turn === route) loading = false;
    }
  }

  function beforeLeave(event) {
    for (const { session } of sessions.values()) {
      if (session.snapshot().pending) {
        event.preventDefault();
        event.returnValue = true;
        return;
      }
    }
  }
  onMount(() => { navigate(); });

  async function signOut() {
    try {
      const result = await fetch("./auth/logout", { method: "POST", headers: { "X-Studio-Write": "1" } });
      if (!result.ok && result.status !== 401) throw new Error();
      location.replace("./signed-out");
    } catch {
      error = "Could not sign out. Retry when the server is available.";
    }
  }

  function newProject() {
    name = description = formError = "";
    dialog.showModal();
    dialog.querySelector("input").focus();
  }
  async function create(event) {
    event.preventDefault();
    if (creating) return;
    creating = true;
    formError = "";
    try {
      const project = await request("projects", "POST", { name, description });
      dialog.close();
      location.hash = "/" + project.id;
    } catch (reason) {
      formError = reason.message;
    } finally {
      creating = false;
    }
  }
  const date = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" });
</script>

<svelte:window onhashchange={navigate} onbeforeunload={beforeLeave} />
{#snippet plus()}<Icon name="add" />{/snippet}
{#snippet brand()}
  <a class="brand" href="#/" aria-label="Stylos projects"></a>
{/snippet}
{#if active}
  <Workspace {tools} {projects} {brand} entry={active} />
{:else}
  <header class="top">
    {@render brand()}
    <span class="divider"></span><strong>Studio</strong>
    <span class="spacer"></span>
    {#if tools}<span class="meta">Studio UI · Stylos r{editorRevision} · v{tools.definition.system.version}</span>{/if}
    {#if tools?.hosted}<button class="plain" onclick={signOut} disabled={[...snapshots.values()].some(s => s.pending)}>Sign out</button>{/if}
  </header>
  <main class="home">
    <div class="line">
      <h1>Projects</h1>
      {#if source && !error}
        <Button size="small" hasLeadingIcon leadingIcon={plus} onclick={newProject} labelText="New project" />
      {/if}
    </div>
    {#if error}
      <section class="notice" role="alert">{error}
        <button class="plain" onclick={navigate}>Retry</button>
        <a href="#/">All projects</a>
      </section>
    {:else if loading}
      <p role="status">Opening Studio…</p>
    {:else}
      <div class="projects">
        {#each projects as project (project.id)}
          {@const cached = snapshots.get(project.id)}
          {@const state = cached?.pending || cached?.project.version >= project.version ? cached : null}
          {@const info = state?.project ?? project}
          {@const radius = state ? state.configuration.corners?.scale ?? 6 : project.radius}
          {@const samples = state ? swatches(state.configuration.colors) : project.swatches}
          {@const height = state?.configuration.scale.anchor ?? project.anchor}
          <a class="project" href={"#/" + project.id}>
            <div class="art" style:--r={(Array.isArray(radius) ? radius[2] : radius) + "px"} style:--h={height + "px"} aria-hidden="true">
              <div class="sample">
                <span class="type">Aa</span>
                <div class="swatches">
                  {#each samples as color, step (step)}
                    <span style:background={color}></span>
                  {/each}
                </div>
                <div class="forms" style:--sample={samples[3]}><span></span><i><Icon name="add" /></i></div>
              </div>
            </div>
            <div class="caption">
              <div class="line">
                <h2>{project.name}</h2>
                {#if project.id === "stylos"}<span class="badge">Default</span>{/if}
                <span class="spacer"></span><Icon name="arrow_forward" />
              </div>
              {#if project.description}<p>{project.description}</p>{/if}
              <div class="line meta">
                <span>{project.publishedRevision ? "Published r" + project.publishedRevision : "Unpublished"}</span>
                {#if state?.pending}<span class="warning">{state.status}</span>
                {:else if info.changed}<span>Draft</span>{/if}
                <span class="spacer"></span><time datetime={info.updatedAt}>{date.format(new Date(info.updatedAt))}</time>
              </div>
            </div>
          </a>
        {/each}
      </div>
    {/if}
  </main>
{/if}
<dialog bind:this={dialog} aria-labelledby="create-heading" oncancel={event => { if (creating) event.preventDefault(); }}>
  <form onsubmit={create}>
    <div class="line">
      <h2 id="create-heading">New project</h2>
      <ButtonIcon variant="ghost" tone="base" size="small" accessibleName="Close"
        state={creating ? "disabled" : "default"} onclick={() => dialog.close()}>
        {#snippet icon()}<Icon name="close" />{/snippet}
      </ButtonIcon>
    </div>
    <p>Start with a copy of Stylos · Published r{source?.publishedRevision}.</p>
    <InputText labelText="Project name" name="name" hasPlaceholder placeholderText="Acme" isRequired bind:value={name} />
    <InputText labelText="Description (optional)" name="description" bind:value={description} />
    {#if formError}<p class="warning" role="alert">{formError}</p>{/if}
    <div class="line end">
      <Button size="small" variant="ghost" tone="base" labelText="Cancel" onclick={() => dialog.close()} state={creating ? "disabled" : "default"} />
      <Button size="small" type="submit" labelText={creating ? "Creating…" : "Create project"} state={creating || !name.trim() ? "disabled" : "default"} />
    </div>
  </form>
</dialog>

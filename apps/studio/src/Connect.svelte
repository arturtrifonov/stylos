<script>
  import { Button, ButtonIcon, Icon, InputText } from "@stylos/ui";
  import { request } from "./client.mjs";

  let { project } = $props();
  const url = $derived("projects/" + project.id + "/connections");
  const address = $derived(new URL("./api/connect/" + project.id + "/", location.href).href);
  const original = "https://www.figma.com/design/SerCLX6cI7yzAO9Pt6Qurh";
  const plugin = "?try-tool-resource-content-id=e3cd76b5-cdaa-4962-856e-5e4108e326ea&try-tool-resource-type=gen_tool";
  let dialog = $state();
  let name = $state("");
  let data = $state.raw();
  let issued = $state.raw();
  let removing = $state.raw();
  let busy = $state(false);
  let error = $state("");
  let copied = $state("");

  export function open() {
    name = copied = "";
    data = issued = removing = undefined;
    dialog.showModal();
    run(async () => { data = await request(url); });
  }

  async function run(work) {
    if (busy) return;
    busy = true;
    error = copied = "";
    try { await work(); }
    catch (reason) { error = reason.message; }
    finally { busy = false; }
  }

  function issue(event) {
    event.preventDefault();
    if (!name.trim()) return;
    run(async () => {
      issued = await request(url, "POST", { name: name.trim() });
      data = { ...data, connections: [issued.connection, ...data.connections] };
      name = "";
    });
  }

  function revoke() {
    run(async () => {
      await request(url + "/" + removing.id, "DELETE");
      data = { ...data, connections: data.connections.filter(item => item.id !== removing.id) };
      removing = undefined;
    });
  }

  async function copy(label, value) {
    error = "";
    try {
      await navigator.clipboard.writeText(value);
      copied = label;
    } catch { error = "Select the value and copy it manually."; }
  }
</script>

{#snippet field(label, value)}
  <div>
    <div class="line">
      <strong>{label}</strong>
      <button class="plain" aria-label={"Copy " + label} onclick={() => copy(label, value)}>
        {copied === label ? "Copied" : "Copy"}
      </button>
    </div>
    <code>{value}</code>
  </div>
{/snippet}

<dialog bind:this={dialog} aria-labelledby="connect-title" oncancel={event => { if (busy) event.preventDefault(); }}
  onclose={() => { issued = undefined; }}>
  <div class="body">
    <div class="line">
      <h2 id="connect-title">Connect</h2>
      <ButtonIcon variant="ghost" tone="base" size="small" accessibleName="Close"
        state={busy ? "disabled" : "default"} onclick={() => dialog.close()}>
        {#snippet icon()}<Icon name="close" />{/snippet}
      </ButtonIcon>
    </div>
    {#if data}
      <div class="line">
        <strong>{project.name}</strong>
        <span class="badge">{data.publishedRevision ? "Published r" + data.publishedRevision : "Unpublished"}</span>
      </div>
      {#if removing}
        <h3>Revoke access for {removing.name}?</h3>
        <p>Connection {removing.id.slice(0, 8)} · Downloads with this token will stop immediately. Files already downloaded will keep working.</p>
        <div class="line end">
          <button class="plain" disabled={busy} onclick={() => { removing = undefined; error = ""; }}>Cancel</button>
          <Button size="small" labelText="Revoke access" onclick={revoke} state={busy ? "disabled" : "default"} />
        </div>
      {:else}
        {@render field("Project URL", address)}
        {#if address.startsWith("https://stylos.arturtrifonov.com/")}
          <details>
            <summary>{project.id === "stylos" ? "Update the original Figma library" : "Connect a Figma library"}</summary>
            {#if project.id === "stylos"}
              <p><a class="link" href={original + plugin} target="_blank" rel="noreferrer">Open the original in Figma</a> and run Stylos Studio.</p>
            {:else}
              <p><a class="link" href={original} target="_blank" rel="noreferrer">Open Stylos in Figma</a>, duplicate the file and run Stylos Studio in your copy.</p>
            {/if}
            {#if data.publishedRevision}
              <p>Download <a class="link" download="figma-library.json"
                href={"./api/projects/" + project.id + "/publications/" + data.publishedRevision + "/figma-library.json"}>figma-library.json (r{data.publishedRevision})</a>.
                Choose it in the plugin, preview and apply. Use the same file for future updates.</p>
            {:else}
              <p>Publish a revision in Studio to download the library for the plugin.</p>
            {/if}
            <p>Publish the library in Figma to use it in other designs.</p>
          </details>
        {/if}
        {#if issued}
          {@render field("Token", issued.token)}
          <p>Save the token for <strong>{issued.connection.name}</strong> ({issued.connection.id.slice(0, 8)}) now. It appears only once. Keep it out of git and Figma files.</p>
          <div class="line end">
            <Button size="small" labelText="Done" onclick={() => { issued = undefined; copied = error = ""; }} />
          </div>
        {:else}
          <p>Each token can read all published revisions of this project. Drafts and unpublished revisions stay private.</p>
          {#if !data.publishedRevision}<p>Downloads start after the first publication.</p>{/if}
          <form onsubmit={issue}>
            <InputText size="small" name="connection" labelText="Connection name" hasPlaceholder placeholderText="Website" isRequired bind:value={name} />
            <div><Button size="small" type="submit" labelText="Create token" state={busy || !name.trim() ? "disabled" : "default"} /></div>
          </form>
          {#if data.connections.length}
            <section aria-label="Active connections">
              {#each data.connections as item (item.id)}
                <div class="line row">
                  <div><strong>{item.name}</strong>
                    <div class="detail"><time datetime={item.createdAt}>{new Date(item.createdAt).toLocaleString("en")}</time> · {item.id.slice(0, 8)}</div>
                  </div>
                  <button class="plain" disabled={busy} onclick={() => { removing = item; error = ""; }}>Revoke</button>
                </div>
              {/each}
            </section>
          {/if}
        {/if}
      {/if}
    {:else if busy}
      <span role="status">Loading connections…</span>
    {/if}
    {#if error}<div class="warning" role="alert">{error}</div>{/if}
  </div>
</dialog>

<style>
  dialog { width: min(520px, calc(100% - 32px)); overflow-wrap: anywhere }
  .body { display: grid; gap: var(--stylos-space-1600); font-size: 14px; grid-template-columns: minmax(0, 1fr) }
  .badge { flex-shrink: 0 }
  code { display: block; user-select: all; padding: var(--stylos-space-1000); margin-top: var(--stylos-space-500); background: var(--wash); font-size: 13px; border-radius: var(--stylos-radius-medium) }
  form { grid-template-columns: minmax(0,1fr) auto; align-items: end; gap: var(--stylos-space-1000) }
  .row { padding: var(--stylos-space-1000) 0; border-top: 1px solid var(--line) }
  .detail { color: var(--sub); font-size: 12px }
  @media (max-width: 480px) { form { grid-template-columns: minmax(0,1fr) } }
</style>

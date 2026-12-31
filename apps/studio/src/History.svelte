<script>
  import { Button, InputText, TextArea } from "@stylos/ui";
  import { request } from "./client.mjs";
  import { display, impact, settings } from "./comparison.mjs";

  let { tools, session, acknowledge, selected = $bindable(), baseline = $bindable(),
    showBaseline = $bindable(), past = $bindable() } = $props();
  const project = $derived($session.project);
  const url = $derived("projects/" + project.id + "/");
  let data = $state.raw();
  let tab = $state("Settings");
  let dialog = $state();
  let operation = $state("");
  let title = $state("");
  let description = $state("");
  let checkpoint = $state(true);
  let busy = $state(false);
  let error = $state("");
  let message = $state("");
  let review = $state.raw();
  let archive = $state.raw();
  const rows = $derived(data?.revisions ?? []);
  const events = $derived(data?.events ?? []);
  // Historical locks can use a different input schema under the same release number.
  const compatible = row => row.system.build === tools.definition.system.build &&
    row.system.version === tools.definition.system.version;
  const available = $derived(rows.filter(compatible));
  const record = number => available.find(row => row.revision === number);
  const candidate = $derived(record(selected));
  const reference = $derived(record(baseline));
  const after = $derived(candidate?.configuration ?? $session.configuration);
  const stale = $derived(data && data.version !== project.version);
  const disabled = $derived(!data || stale || busy || $session.pending);
  const published = $derived(events.some(e => e.revision === selected));
  const changes = $derived(reference ? settings(reference.configuration, after) : []);
  const result = $derived(reference && tab === "Impact" ? impact(tools, reference.configuration, after, project.contrast) : null);
  const saveChanges = $derived(rows.length ? settings(rows[0].configuration, $session.configuration) : []);
  const date = value => new Date(value).toLocaleString("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const label = row => row.message.split("\n")[0];
  const name = number => number ? "r" + number : "Draft";

  $effect(() => { past = showBaseline && reference ? reference.configuration : after; });
  // Opening the timeline can overlap the last autosave. Read history
  // against the final acknowledged version before allowing a command.
  $effect(() => {
    if ($session.pending || (data && data.version >= project.version)) return;
    let active = true;
    request(url + "history").then(value => {
      if (active) {
        data = value;
        if (!reference) baseline = defaultBaseline(selected);
      }
    }).catch(reason => { if (active) error = reason.message; });
    return () => { active = false; };
  });

  function defaultBaseline(number) {
    const current = record(project.publishedRevision);
    if (current && current.revision !== number) return current.revision;
    return available.find(row => row.revision !== number)?.revision ?? null;
  }

  function select(number, resetBaseline = false) {
    const row = rows.find(item => item.revision === number);
    if (row && !compatible(row)) {
      archive = row;
      open("archive");
      return;
    }
    selected = number;
    showBaseline = false;
    message = "";
    if (resetBaseline || !reference || baseline === number) baseline = defaultBaseline(number);
  }

  function open(mode) {
    operation = mode;
    if (data) error = "";
    message = "";
    if (!dialog.open) dialog.showModal();
  }
  export function startSave() {
    select(null);
    title = description = "";
    open("save");
  }
  function restore() {
    checkpoint = true;
    title = "Before restoring r" + selected;
    description = "";
    open("restore");
  }
  async function send(action, extra = {}) {
    const result = await request(url + action, "POST", {
      projectId: project.id, build: project.draft.system.build, version: project.version,
      baseRevision: project.latestRevision, publishedRevision: project.publishedRevision, revision: selected, ...extra,
    });
    if (action === "review") return result;
    acknowledge(result, action === "restore");
    data = result.history;
  }
  async function run(action) {
    if (disabled) return;
    busy = true;
    error = message = "";
    try {
      if (action === "save" || action === "both") {
        await send("revisions", { title, description });
        select(project.latestRevision);
        message = "Saved r" + selected;
      }
      if (action === "review" || action === "both") {
        review = null;
        open("review");
        review = await send("review");
        return;
      }
      if (action === "restore") {
        const source = selected;
        await send("restore", project.changed && checkpoint ? { checkpoint: { title } } : { discard: true });
        select(null, true);
        message = "Restored r" + source + " to draft";
      }
      if (action === "publish") {
        await send("publish");
        message = "Published r" + selected;
      }
      dialog.close();
    } catch (reason) {
      error = reason.message;
    } finally { busy = false; }
  }
</script>

<aside class="timeline" aria-label="Project history">
  <h2>History</h2>
  <button class="row" aria-pressed={!selected} onclick={() => select(null)}>
    <strong>Draft</strong><small>{!project.latestRevision ? "No revisions yet" : project.changed ? "Unversioned edits" : "Matches r" + project.latestRevision}</small>
  </button>
  <h3>Revisions</h3>
  {#each rows as row (row.revision)}
    <button class="row" aria-pressed={selected === row.revision} onclick={() => select(row.revision)}>
      <span class="line"><strong>r{row.revision}</strong>
        {#if row.revision === project.publishedRevision}<span class="live">Published</span>{/if}
      </span>
      <span>{label(row)}</span>
      {#if !compatible(row)}<small>Archived · {row.system.build.slice(0, 7)}</small>{/if}
      <small title={row.createdAt}>{date(row.createdAt)}</small>
    </button>
  {:else}
    <p>{data ? "Save a revision to start your history." : "Loading…"}</p>
  {/each}
  {#if events.length}
    <h3>Publications</h3>
    {#each events as event (event.eventId)}
      <button class="event line" onclick={() => select(event.revision)}>
        <strong>r{event.revision}</strong><small title={event.publishedAt}>{date(event.publishedAt)}</small>
      </button>
    {/each}
  {/if}
</aside>

<aside class="detail" aria-label="Revision details">
  <h2>{candidate ? name(selected) + " · " + label(candidate) : "Draft"}</h2>
  {#if candidate}
    {#if candidate.message.includes("\n")}<p class="description">{candidate.message.slice(label(candidate).length).trim()}</p>{/if}
    <p>{new Date(candidate.createdAt).toLocaleString()}</p>
    <div class="buttons">
      {#if selected !== project.publishedRevision}
        <Button size="small" labelText={published ? "Republish" : "Publish"} state={disabled ? "disabled" : "default"} onclick={() => run("review")} />
      {:else}
        <span class="live">Published</span>
      {/if}
      <button class="link" disabled={disabled} onclick={restore}>Restore to draft</button>
    </div>
    {#if published}
      <details>
        <summary>Download files</summary>
        {@render downloads(selected)}
      </details>
    {/if}
  {:else}
    <p>{!project.changed && project.latestRevision ? "Matches the latest saved revision." : "Save a revision to publish these settings."}</p>
  {/if}
  {#if $session.pending}<p>Waiting for draft to save…</p>{/if}
  {#if message}<p role="status">{message}</p>{/if}
  {#if error && !operation}<p role="alert">{error}</p>{/if}
  {#if stale}<p role="alert">Project changed. Reload before continuing.</p>{/if}
  {#if reference}
    <label class="compare">Compare against
      <select bind:value={baseline} onchange={() => showBaseline = false}>
        {#each available.filter(row => row.revision !== selected) as row (row.revision)}
          <option value={row.revision}>r{row.revision} · {row.revision === project.publishedRevision ? "Published · " : ""}{label(row)}</option>
        {/each}
      </select>
    </label>
    <div class="segment" aria-label="Comparison">
      {#each ["Settings", "Impact"] as item}
        <button aria-pressed={tab === item} onclick={() => tab = item}>{item}</button>
      {/each}
    </div>
    <p>r{baseline} → {name(selected)}</p>
    {#if tab === "Settings"}
      {@render differences(changes)}
    {:else if result}
      <strong>{result.values} values · {result.bindings} bindings</strong>
      <p>Partial coverage · {result.components.length} affected components</p>
      {#if result.components.length}<p>{result.components.join(", ")}</p>{/if}
      <details><summary>Coverage</summary>
        <p>Color · {result.coverage.colorComponents.join(", ")}</p>
        <p>Geometry · {result.coverage.geometryFamilies.join(", ")}</p>
      </details>
      <details><summary>Contrast · {result.added.length} new · {result.fixed.length} fixed</summary>
        {#each [...result.added, ...result.fixed] as check}
          <p>{check.change} · {check.level} · {check.id}</p>
        {/each}
      </details>
      {#each result.groups as [kind, items]}
        <details><summary>{kind} · {items.length}</summary>
          {#each items as item}
            <div class="change"><small>{item.id} · {item.kinds.join(", ")}</small>
              <div>{display(item.before?.value)} → {display(item.after?.value)}</div>
              {#if item.kinds.includes("binding")}
                <small>{item.before.sources.join(", ")} → {item.after.sources.join(", ")}</small>
              {/if}
            </div>
          {/each}
        </details>
      {/each}
    {/if}
  {/if}
</aside>

{#snippet downloads(number)}
  {#each ["stylos.lock.json", "tokens.css", "figma-library.json", "manifest.json"] as file (file)}
    <a class="link" href={"./api/" + url + "publications/" + number + "/" + file} download={file}>{file}</a>
  {/each}
{/snippet}

{#snippet differences(items)}
  {#each items as change}
    <div class="change">
      <small>{change.path.join(" / ")}</small>
      <div>{display(change.before)} → <strong>{display(change.after)}</strong></div>
    </div>
  {:else}<p>Identical settings</p>{/each}
{/snippet}

<dialog bind:this={dialog} aria-labelledby="history-title" oncancel={event => { if (busy) event.preventDefault(); }}
  onclose={() => { operation = ""; error = ""; }}>
  {#if operation === "archive"}
    <h2 id="history-title">r{archive.revision} · {label(archive)}</h2>
    <p>Archived · {new Date(archive.createdAt).toLocaleString()}</p>
    <p>Preview, comparison, restore and publication require the original Stylos build
      <strong title={archive.system.build}>{archive.system.build.slice(0, 7)}</strong>.</p>
    {#if events.some(event => event.revision === archive.revision)}
      <h3>Download original files</h3>
      {@render downloads(archive.revision)}
    {/if}
    <div class="buttons"><button class="plain" onclick={() => dialog.close()}>Close</button></div>
  {:else if operation === "save"}
    <form onsubmit={event => { event.preventDefault(); run("save"); }}>
      <h2 id="history-title">Save revision</h2>
      {#if rows.length}
        <details><summary>Changes since r{project.latestRevision} · {saveChanges.length}</summary>
          {@render differences(saveChanges)}
        </details>
      {:else if data}<p>First revision of {project.name}</p>{/if}
      <InputText labelText="Revision title" name="title" isRequired bind:value={title} />
      <TextArea labelText="Description (optional)" maxlength={2000} bind:value={description} />
      <div class="buttons">
        <button type="button" class="plain" disabled={busy} onclick={() => dialog.close()}>Cancel</button>
        <button type="button" class="link" disabled={disabled || !title.trim()} onclick={() => run("both")}>Save and publish</button>
        <Button type="submit" size="small" labelText="Save" state={disabled || !title.trim() ? "disabled" : "default"} />
      </div>
    </form>
  {:else if operation === "restore"}
    <form onsubmit={event => { event.preventDefault(); run("restore"); }}>
      <h2 id="history-title">Restore r{selected} to draft?</h2>
      <p>This replaces draft settings. Publication and contrast policy stay the same.</p>
      {#if project.changed}
        <label><input type="checkbox" bind:checked={checkpoint} /> Save current edits as a revision first</label>
        {#if checkpoint}
          <InputText labelText="Checkpoint title" name="checkpoint" isRequired bind:value={title} />
        {:else}<p class="warning">Unversioned edits will be lost.</p>{/if}
      {/if}
      <div class="buttons">
        <button class="plain" type="button" disabled={busy} onclick={() => dialog.close()}>Cancel</button>
        <Button size="small" type="submit" labelText="Restore" state={disabled || (project.changed && checkpoint && !title.trim()) ? "disabled" : "default"} />
      </div>
    </form>
  {:else if operation === "review"}
    <h2 id="history-title">Publish r{selected} · {label(candidate)}?</h2>
    {#if review}
      <p>{review.publishedRevision ? "Replaces r" + review.publishedRevision : "First publication"} · CSS and Figma library data</p>
      {#if review.publishedRevision}
        {@const released = record(review.publishedRevision)}
        <details><summary>Changes since r{released.revision} · {label(released)}</summary>
          {@render differences(settings(released.configuration, after))}
        </details>
      {/if}
      {#if review.draftDiffers}
        <details><summary>Draft changes are excluded</summary>
          {@render differences(settings(after, $session.configuration))}
        </details>
      {/if}
      <h3>Contrast</h3>
      <p>AA · {review.policy.aa} / AAA · {review.policy.aaa}</p>
      {#if review.publishedRevision}<p>{review.added} new failures · {review.fixed} fixed since r{review.publishedRevision}</p>{/if}
      <p>{review.context} uses need background context</p>
      {#each ["block", "warn"] as action}
        {@const notices = review.notices.filter(n => n.action === action)}
        <details><summary>{notices.length} {action === "warn" ? "warnings" : "blocking uses"}</summary>
          {#each notices as notice}
            <p>{notice.id} · {notice.checks.map(c => c.level).join(", ")} · {notice.ratio?.toFixed(2)}</p>
          {/each}
        </details>
      {/each}
      {#if review.warnings.length}
        <details><summary>{review.warnings.length} other warnings</summary>
          {#each review.warnings as issue}<p>{issue}</p>{/each}
        </details>
      {/if}
      {#each review.blockers as issue}<p class="warning">{issue}</p>{/each}
      {#if review.blocked}<p class="warning">Resolve blocking checks before publishing.</p>{/if}
    {:else if busy}<p>Checking this revision…</p>{/if}
    <div class="buttons">
      <button class="plain" disabled={busy} onclick={() => dialog.close()}>Cancel</button>
      <Button size="small" labelText={published ? "Confirm republish" : "Confirm publication"}
        state={disabled || !review || review.blocked ? "disabled" : "default"} onclick={() => run("publish")} />
    </div>
  {/if}
  {#if error}<p role="alert">{error}</p>{/if}
  {#if stale}<p role="alert">Project changed. Reload before continuing.</p>{/if}
</dialog>

<style>
  aside {
    padding: 26px clamp(14px, 1.45vw, 22px);
    font-size: 14px;
    overflow-wrap: anywhere;
    min-height: calc(100dvh - 123px);
  }
  .detail { grid-column: 3; grid-row: 1; border: 0; border-left: 1px solid var(--line) }
  h2 { font-size: 21px }
  h3 { margin: 28px 0 10px; font-size: 15px }
  .timeline h2 { margin-bottom: var(--stylos-space-1600) }
  .row, .event {
    width: calc(100% + 16px);
    padding: var(--stylos-space-800) var(--stylos-space-700);
    margin: 2px -8px;
    text-align: left;
    border-radius: var(--stylos-radius-medium);
  }
  .row { display: grid; gap: var(--stylos-space-200) }
  .event { padding-block: var(--stylos-space-500) }
  .row:hover, .event:hover { background: var(--wash) }
  .row[aria-pressed=true] { color: var(--accent); background: var(--tint) }
  p, small { color: var(--sub) }
  small { font-size: 12px }
  p { margin: 8px 0; font-size: 14px }
  .description { white-space: pre-line }
  .live { font-size: 12px; color: var(--stylos-color-text-success); background: var(--stylos-color-background-success); font-weight: 580; padding: var(--stylos-space-200) var(--stylos-space-600); border-radius: var(--stylos-radius-small) }
  .buttons { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; margin-block: 18px }
  .link, [role=status] { color: var(--accent); font-weight: 560 }
  .link:hover { text-decoration: underline }
  a.link { display: block; padding-block: var(--stylos-space-200) }
  .compare { display: block; margin-top: var(--stylos-space-2000); padding-top: 18px; border-top: 1px solid var(--line) }
  select {
    display: block;
    font: inherit;
    width: 100%;
    border: 1px solid var(--stylos-color-border-default);
    background: var(--paper);
    padding: var(--stylos-space-700);
    margin-top: var(--stylos-space-500);
    border-radius: var(--stylos-radius-medium);
    color: var(--ink);
  }
  .segment { margin: 16px 0; gap: var(--stylos-space-300) }
  .segment button { flex: 1; justify-content: center }
  .change { border-bottom: 1px solid var(--line); padding-block: var(--stylos-space-800) }
  details { margin-top: var(--stylos-space-1000); overflow-wrap: anywhere }
  summary { cursor: pointer; font-weight: 550 }
  dialog { width: min(475px, 94vw); overflow-wrap: anywhere }
  dialog .buttons { justify-content: flex-end; margin-bottom: 0 }
  dialog h2 { margin-bottom: 14px }
  dialog form { gap: var(--stylos-space-1200) }
  dialog details[open] { max-height: 28vh; overflow-y: auto }
  dialog form h2, dialog form .buttons { margin: 0 }
  [role=alert] { color: var(--stylos-color-text-danger) }
  @media (max-width: 930px) {
    .detail { grid-column: 2 }
    aside { min-height: 0; max-height: 420px; overflow: auto }
  }
</style>

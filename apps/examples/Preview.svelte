<script>
  import { untrack } from "svelte";
  import { Button, ButtonIcon, DropdownItemDefault, Icon, InputText, Select, Tag, TagInteractive } from "@stylos/ui";

  const labels = { "extra small": "XS", small: "S", medium: "M", large: "L", "extra large": "XL" };
  const roles = ["Editor", "Viewer", "Admin"];
  const members = [
    { name: "Alex Chen", email: "alex@example.com", role: "Admin" },
    { name: "Robin Silva", email: "robin@example.com", role: "Editor" },
    { name: "Jamie Lee", email: "jamie@example.com", role: "Viewer" },
    { name: "Iris Kim", email: "iris@example.com", role: "Editor" },
    { name: "Noah Park", email: "noah@example.com", role: "Viewer" },
  ];
  let { scene = "Team", sizes = Object.keys(labels), initial, oninputs } = $props();
  // Only the active example renders. Its inputs outlive the components.
  let data = $state(untrack(() => initial ?? {
    email: "", role: "Editor", invitations: [],
    query: "", filter: "All roles", reverse: false,
    state: "Default", rows: Object.fromEntries(Object.keys(labels).map((size, i) =>
      [size, { name: members[i].name, role: members[i].role, emptyName: "", emptyRole: "", added: false, pinned: false }])),
  }));
  $effect(() => oninputs?.($state.snapshot(data)));
  const filtered = $derived(members.filter(member =>
    (data.filter === "All roles" || data.filter === member.role) &&
    (member.name + " " + member.email).toLowerCase().includes(data.query.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name) * (data.reverse ? -1 : 1)));
  const duplicate = $derived([...members, ...data.invitations].some(m => m.email === data.email.trim().toLowerCase()));
  function invite(event) {
    event.preventDefault();
    if (duplicate || !data.role) return;
    const email = data.email.trim().toLowerCase();
    data.invitations.unshift({ name: email.split("@")[0], email, role: data.role });
    data.email = "";
  }
</script>

{#snippet plus()}<Icon name="add" />{/snippet}
{#snippet check()}<Icon name="check" />{/snippet}
{#snippet person()}<Icon name="person" />{/snippet}
{#snippet search()}<Icon name="search" />{/snippet}
{#snippet clear()}<Icon name="close" />{/snippet}
{#snippet sort()}<Icon name={data.reverse ? "arrow_upward" : "arrow_downward"} />{/snippet}
{#snippet options()}
  {#each roles as role}<DropdownItemDefault value={role} labelText={role} />{/each}
{/snippet}
{#snippet member(row, pending = false)}
  <li>
    <span class="avatar" aria-hidden="true">{row.name.split(" ").map(part => part[0]).join("").slice(0, 2).toUpperCase()}</span>
    <span class="identity"><strong>{row.name}</strong><span>{row.email}</span></span>
    {#if pending}<span class="pending">Invited</span>{/if}
    <span>{row.role}</span>
    {#if pending}
      <ButtonIcon size={sizes.includes("small") ? "small" : "medium"} variant="ghost" tone="base" icon={clear}
        accessibleName={"Cancel invitation to " + row.email}
        onclick={() => data.invitations = data.invitations.filter(item => item.email !== row.email)} />
    {/if}
  </li>
{/snippet}

<main class:matrix={scene === "Components"}>
  {#if scene === "Team"}
    <h2>Invite teammates</h2>
    <p>Try an invitation here. No email will be sent.</p>
    <form onsubmit={invite}>
      <InputText hasPlaceholder labelText="Email address" type="email" placeholderText="name@example.com" isRequired
        hasLeadingIcon leadingIcon={person} bind:value={data.email}
        validation={duplicate ? "error" : "off"} additionalText="Already on the team" />
      <Select labelText="Role" bind:value={data.role} inputText={data.role}>
        {@render options()}
      </Select>
      <Button type="submit" labelText="Invite" hasLeadingIcon leadingIcon={plus} state={duplicate ? "disabled" : "default"} />
    </form>
    <h3>Team members <span>{members.length}</span></h3>
    <ul aria-live="polite">
      {#each data.invitations as row (row.email)}{@render member(row, true)}{/each}
      {#each members as row}{@render member(row)}{/each}
    </ul>
  {:else if scene === "Toolbar"}
    <h2>Team members</h2>
    <div class="filters">
      <InputText hasPlaceholder hasLabel={false} accessibleName="Search members" placeholderText="Search members"
        hasLeadingIcon leadingIcon={search} bind:value={data.query} />
      <Select hasLabel={false} accessibleName="Filter by role" bind:value={data.filter} inputText={data.filter}>
        <DropdownItemDefault value="All roles" labelText="All roles" />
        {@render options()}
      </Select>
      <ButtonIcon variant="outline" tone="base" icon={sort} accessibleName={data.reverse ? "Sort ascending" : "Sort descending"}
        onclick={() => data.reverse = !data.reverse} />
      <Button labelText="Reset" variant="ghost" onclick={() => {
        data.query = ""; data.filter = "All roles"; data.reverse = false;
      }} />
    </div>
    <ul aria-live="polite">
      {#each filtered as row (row.email)}{@render member(row)}{:else}<li>No matching members</li>{/each}
    </ul>
  {:else}
    <div class="states" role="group" aria-label="Component state">
      {#each ["Default", "Empty", "Error", "Read only", "Disabled"] as mode}
        <Button size={sizes.includes("small") ? "small" : "medium"} labelText={mode}
          variant={data.state === mode ? "base" : "ghost"} onclick={() => data.state = mode} />
      {/each}
    </div>
    {@const state = data.state === "Disabled" ? "disabled" : data.state === "Read only" ? "read only" : "default"}
    {@const validation = data.state === "Error" ? "error" : "off"}
    {@const disabled = state === "disabled" ? "disabled" : "default"}
    <div class="row heading"><span>Size</span><span>Input Text</span><span>Select</span><span>Button</span><span>Icon</span></div>
    {#each sizes as size (size)}
      {@const row = data.rows[size]}
      {@const key = data.state === "Empty" ? "emptyName" : "name"}
      {@const role = data.state === "Empty" ? "emptyRole" : "role"}
      <div class="row">
        <strong>{labels[size]}</strong>
        <InputText hasPlaceholder {size} {state} {validation} hasLabel={false} accessibleName={"Member " + labels[size]}
          placeholderText="Name" additionalText="Check name" bind:value={row[key]} oninput={() => row.added = false} />
        <Select {size} {state} {validation} hasLabel={false} accessibleName={"Role " + labels[size]}
          additionalText="Check role" placeholderText="Role" hasClearButton bind:value={row[role]} inputText={row[role]}>
          {@render options()}
        </Select>
        <Button {size} state={disabled} hasLeadingIcon leadingIcon={row.added ? check : plus}
          variant={row.added ? "outline" : "base"} labelText={row.added ? "Added" : "Add"}
          onclick={() => row.added = !row.added} />
        <ButtonIcon {size} state={disabled} variant="outline" icon={row.added ? check : plus}
          accessibleName={(row.added ? "Remove " : "Add ") + labels[size]} onclick={() => row.added = !row.added} />
      </div>
    {/each}
    <h3>Tags</h3>
    <div class="tags">
      {#each sizes as size (size)}
        {@const row = data.rows[size]}
        <div>
          <strong>{labels[size]}</strong>
          <Tag {size} labelText="Team" tone="primary" />
          <TagInteractive {size} state={disabled} variant={row.pinned ? "fill" : "outline"}
            labelText={row.pinned ? "Unpin" : "Pin"} onclick={() => row.pinned = !row.pinned} />
        </div>
      {/each}
    </div>
  {/if}
</main>

<style>
  main {
    --line: var(--stylos-color-border-secondary);
    --muted: var(--stylos-color-text-tertiary);
    --gap: var(--stylos-space-1000);
    --block: var(--stylos-space-2000);
    color: var(--stylos-color-text-base);
    font: 450 14px/1.4 Georama, sans-serif;
    max-width: 680px;
    padding: clamp(20px, 5vw, 48px);
    margin: auto;
    container-type: inline-size;
  }
  h2, h3, p, ul { margin: 0; padding: 0; }
  h2 { font-size: 24px; font-weight: 610; letter-spacing: -.025em; }
  h3 { font-weight: 590; font-size: 16px; margin-block: calc(1.4 * var(--block)) var(--gap); }
  p, h3 span { color: var(--muted); margin-top: 4px; }
  form, .filters { display: grid; grid-template-columns: minmax(0, 1fr) minmax(145px, 26%) auto;
    gap: var(--gap); align-items: end; margin-block: var(--block); }
  form :global(.stylos-button) { align-self: end; }
  form:has(:global([data-validation="error"])) :global(.stylos-input-text) { grid-column: 1 / -1; }
  form:has(:global([data-validation="error"])) { grid-template-columns: minmax(0, 1fr) auto; }
  .filters { grid-template-columns: minmax(0, 1fr) minmax(150px, 25%) auto auto; }
  main :global(.stylos-input-text), main :global(.stylos-select) { min-width: 0; width: 100%; }
  ul { list-style: none; }
  li { border-top: 1px solid var(--line); display: flex; align-items: center; gap: var(--gap);
    padding-block: var(--gap); color: var(--muted); }
  .avatar { display: grid; place-items: center; flex: none; border-radius: 50%; width: 36px; height: 36px;
    font-size: 13px; font-weight: 610; color: var(--stylos-color-text-primary); background: var(--stylos-color-surface-subtle-primary-default); }
  .identity { display: grid; flex: 1; min-width: 0; overflow-wrap: anywhere; font-size: 13px; }
  strong { font-weight: 570; color: var(--stylos-color-text-base); font-size: 14px; }
  .pending { color: var(--stylos-color-text-primary); font-size: 12px; }
  .tags { display: flex; flex-wrap: wrap; gap: var(--block); }
  .tags div { display: grid; justify-items: start; align-content: start; gap: var(--gap); }
  .matrix { max-width: 940px; padding: var(--block); }
  .states { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: var(--block); }
  .row { display: grid; grid-template-columns: 38px minmax(0, 1fr) minmax(0, 1fr) minmax(155px, max-content) 76px;
    align-items: center; gap: var(--gap); padding-block: var(--gap); border-top: 1px solid var(--line); }
  .heading { color: var(--muted); font-size: 13px; border: 0; }
  .row :global(.stylos-button) { justify-self: start; }
  li :global(.stylos-button-icon) { align-self: center; }
  @container (max-width: 715px) {
    .heading { display: none; }
    .row { grid-template-columns: 34px minmax(0, 1fr) auto; }
    .row :global(.stylos-select) { grid-column: 2; grid-row: 2; }
    .row :global(.stylos-button-icon) { grid-column: 3; }
  }
  @container (max-width: 550px) {
    form, .filters { grid-template-columns: minmax(0, 1fr) auto; }
    form :global(.stylos-input-text), .filters :global(.stylos-input-text) { grid-column: 1 / -1; }
    .filters :global(.stylos-button) { grid-column: 1 / -1; justify-self: start; }
  }
  @container (max-width: 380px) {
    .row { grid-template-columns: minmax(0, 1fr) auto; }
    .row :global(.stylos-input-text), .row :global(.stylos-select) { grid-column: 1 / -1; grid-row: auto; }
    .row strong { grid-column: 1 / -1; }
    .row :global(.stylos-button-icon) { grid-column: 2; }
  }
</style>

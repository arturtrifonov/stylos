<script>
  import { Icon } from "@stylos/ui";

  let { tones, steps, rowOf, hex, role, title, label, slot, select, choose, disabledRatio, disabledOnly = $bindable() } = $props();
  const states = ["default", "hover", "active", "disabled"];
  const extras = [
    ["Text", ["text/secondary", "text/tertiary", "text/inverted", "text/static-light", "text/static-dark"]],
    ["Background", ["background/base", "background/secondary", "background/tertiary"]],
    ["Border", ["border/secondary"]],
    ["Shadow", ["shadow/base", "shadow/primary", "shadow/backdrop"]],
    ["Focus", ["focus/primary"]],
  ];
  function filter(value) {
    disabledOnly = value;
    if (value && !slot.endsWith("/disabled")) select("text/disabled");
  }
</script>

<div class="line heading">
  <h2>Semantic colors</h2>
  <span class="spacer"></span>
  <div class="segment" role="group" aria-label="Show roles">
    <button aria-pressed={!disabledOnly} onclick={() => filter(false)}>All roles</button>
    <button aria-pressed={disabledOnly} onclick={() => filter(true)}>Disabled</button>
  </div>
</div>

<div class="roles">
  <div class="role-grid tone-head">
    <div class="axes"><span>Tone →</span><strong>Role ↓</strong></div>
    {#each tones as key}
      {@const row = rowOf(key)}
      <button class="tone-head-button" aria-label={"Choose palette row for " + title(key)} aria-haspopup="dialog"
        title={"Change " + title(key) + " palette row"} onclick={() => choose(key)}>
        <strong>{title(key)}</strong>
        <span class="strip">{#each steps as n}<i style:background={hex(row, n)}></i>{/each}</span>
        <span class="tone-row"><span>{title(row)}</span><Icon name="keyboard_arrow_down" /></span>
      </button>
    {/each}
  </div>
  {#if !disabledOnly}
    <div class="role-grid">
      <strong>Text</strong>
      {#each tones as key}{@render sample("text/" + key)}{/each}
    </div>
  {/if}
  <div class="role-grid">
    <strong>Text · Disabled</strong>
    <div class="shared">{@render sample("text/disabled")}</div>
  </div>
  {#if !disabledOnly}
    <div class="role-grid">
      <strong>Border</strong>
      {#each tones as key}{@render sample("border/" + (key === "base" ? "default" : key))}{/each}
    </div>
    <div class="role-grid">
      <strong>Background</strong>
      <span class="meta empty" title="The page background has a fixed source. See Background below.">—</span>
      {#each tones.slice(1) as key}{@render sample("background/" + key)}{/each}
    </div>
  {/if}
  {#each ["bold", "subtle"] as use}
    <h3>Surface · {title(use)}</h3>
    {#each disabledOnly ? ["disabled"] : states as state}
      <div class="role-grid">
        <span class="state-label">{title(state)}</span>
        {#each tones as key}
          {@render sample(["surface", use, key, state].join("/"))}
        {/each}
      </div>
    {/each}
  {/each}
  {#if !disabledOnly}
    {#each extras as [group, paths]}
      <h3>{group}</h3>
      <div class="other-roles">
        {#each paths as item}
          <div>
            <span class="meta">{item === "background/base" ? "Page · Base" : title(item.split("/")[1].replace("-", " "))}</span>
            {@render sample(item)}
          </div>
        {/each}
      </div>
    {/each}
  {/if}
</div>

{#snippet sample(item)}
  {@const color = role(item)}
  {@const name = label(color.ref.slice(8))}
  {@const mark = color.binding.startsWith("palette/") ? "Pinned" : color.binding.startsWith("tone/") ? "Step" : ""}
  {@const example = disabledOnly && item.startsWith("surface/")}
  <button class="role-cell" class:with-example={example} aria-pressed={slot === item} aria-label={item}
    title={label(item) + " · " + name + (mark ? " · " + mark : "")} onclick={() => select(item)}>
    {#if example}
      <strong style:background={color.value} style:color={role("text/disabled").value}>Aa</strong>
    {:else}
      <i style:background={color.value} style:opacity={color.alpha}></i>
    {/if}
    <span>{name.slice(0,name.lastIndexOf(" "))}</span> {name.split(" ").at(-1)}
    {#if item === "text/disabled"}<span class="meta">Shared across all tones</span>{/if}
    {#if mark}<small>{mark}</small>{:else if color.alpha !== 1}<small>{Math.round(color.alpha * 100)}%</small>{/if}
    {#if example}<span class="meta reading">{disabledRatio(item).toFixed(2)}:1</span>{/if}
  </button>
{/snippet}

<script>
  import { Icon } from "@stylos/ui";

  let { disabled, tones, steps, rowOf, hex, role, title, label, slot, select, choose, disabledRatio, disabledOnly = $bindable() } = $props();
  const states = ["default", "hover", "active", "disabled"];
  const groups = $derived([
    ["Text", "text", [...tones, "secondary", "tertiary", "inverted", "static-light", "static-dark", "disabled"]],
    ["Background", "background", [...tones, "secondary", "tertiary"]],
    ["Border", "border", ["default", ...tones.slice(1), "secondary"]],
    ["Surface · Bold", "surface/bold", states],
    ["Surface · Subtle", "surface/subtle", states],
    ["Shadow", "shadow", ["base", "primary", "backdrop"]],
    ["Focus", "focus", ["primary"]],
  ]);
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
  <section class="tone-head">
    <h3>Tones</h3>
    <div class="role-grid">
      {#each tones as key (key)}
        {@const row = rowOf(key)}
        <button {disabled} class="tone-head-button" aria-label={"Choose palette row for " + title(key)} aria-haspopup="dialog"
          title={"Change " + title(key) + " palette row"} onclick={() => choose(key)}>
          <span class="tone-row"><strong>{title(key)}</strong><Icon name="edit" /></span>
          <span class="strip">{#each steps as n (n)}<i style:background={hex(row, n)}></i>{/each}</span>
          <span>{title(row)}</span>
        </button>
      {/each}
    </div>
  </section>
  {#each groups as [name, group, variants] (group)}
    {@const surface = group.startsWith("surface/")}
    {#if !disabledOnly || variants.includes("disabled")}
      <section>
        <h3>{name}</h3>
        {#if surface}
          {#each disabledOnly ? ["disabled"] : variants as state (state)}
            <h4>{title(state)}</h4>
            <div class="role-grid">
              {#each tones as tone (tone)}
                {@render sample([group, tone, state].join("/"), title(tone))}
              {/each}
            </div>
          {/each}
        {:else}
          <div class="role-grid">
            {#each disabledOnly ? ["disabled"] : variants as variant (variant)}
              {@render sample(group + "/" + variant, title(variant.replace("-", " ")))}
            {/each}
          </div>
        {/if}
      </section>
    {/if}
  {/each}
</div>

{#snippet sample(item, caption)}
  {@const color = role(item)}
  {@const name = label(color.ref.slice(8))}
  {@const example = disabledOnly && item.startsWith("surface/")}
  <button class="role-item" aria-pressed={slot === item} aria-label={item}
    title={label(item) + " · " + name} onclick={() => select(item)}>
    <span class="role-label">{caption}
      {#if color.alpha !== 1}<small>{Math.round(color.alpha * 100)}%</small>{/if}
    </span>
    <span class="role-cell" class:with-example={example}>
      {#if example}
        <strong style:background={color.value} style:color={role("text/disabled").value}>Aa</strong>
      {:else}
        <i style:background={color.value} style:opacity={color.alpha}></i>
      {/if}
      <span>{name.slice(0,name.lastIndexOf(" "))}</span> {name.split(" ").at(-1)}
      {#if example}<span class="meta reading">{disabledRatio(item).toFixed(2)}:1</span>{/if}
    </span>
  </button>
{/snippet}

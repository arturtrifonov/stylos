<script>
  import { Button, InputText, Icon } from "@stylos/ui";
  import { untrack } from "svelte";

  let { sizes, initial, oninputs } = $props();
  const names = { "extra small": "XS", small: "S", medium: "M", large: "L", "extra large": "XL" };
  const defaults = { "extra small": "Alex Chen", small: "Robin Silva", medium: "Jamie Lee", large: "Iris Kim", "extra large": "Noah Park" };
  let values = $state(untrack(() => initial?.values ?? defaults));
  let added = $state(untrack(() => initial?.added ?? {}));

  $effect(() => oninputs($state.snapshot({ values, added })));
</script>

{#snippet plus()}<Icon name="add" />{/snippet}
{#snippet check()}<Icon name="check" />{/snippet}
<main>
  <div class="row heading"><span>Size</span><span>Input Text</span><span>Button</span></div>
  {#each sizes as size (size)}
    <div class="row">
      <strong>{names[size]}</strong>
      <InputText {size} hasLabel={false} accessibleName={"Member " + names[size]} bind:value={values[size]}
        oninput={() => added[size] = false} />
      <Button {size} hasLeadingIcon leadingIcon={added[size] ? check : plus}
        variant={added[size] ? "outline" : "base"} labelText={added[size] ? "Added" : "Add"}
        onclick={() => added[size] = !added[size]} />
    </div>
  {/each}
</main>

<style>
  :global(body) {
    margin: 0;
    font: 500 14px Georama, sans-serif;
    color: #233649;
    background: white;
    --edge: #e2e8ef;
    --muted: #62778d;
  }
  :global(html[data-theme="dark"] body) {
    color: #edf2ff;
    background: #19212d;
    --edge: #354458;
    --muted: #a4b7ca;
  }
  main { padding: 8px 5% 24px; }
  .row {
    display: grid;
    grid-template-columns: 48px minmax(0, 1fr) minmax(34%, max-content);
    align-items: center;
    gap: 16px;
    min-height: 84px;
    padding: 12px 0;
    box-sizing: border-box;
    border-bottom: 1px solid var(--edge);
  }
  .row :global(.stylos-button) { justify-self: start; align-self: center; }
  .row :global(.stylos-input-text) { min-width: 0; width: 100%; }
  .row:last-child { border-bottom: none; }
  .heading { min-height: 44px; color: var(--muted); font-size: 13px; }
  strong { font-weight: 600; }
  @media (max-width: 580px) {
    .row { grid-template-columns: 30px minmax(0, 1fr) minmax(32%, max-content); gap: 10px; }
  }
  @media (max-width: 440px) {
    .heading { display: none; }
    .row { grid-template-columns: 30px minmax(0, 1fr); gap: 14px 6px; }
    .row :global(.stylos-button) { grid-column: 2; }
  }
</style>

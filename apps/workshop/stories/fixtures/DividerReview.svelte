<script lang="ts">
  import { Button, CheckboxText, Divider } from "@stylos/ui";
  const findings = ["Search starts from the wrong field", "Filters reset after saving", "Export ignores the selected rows"];
</script>

<div class="divider-review">
  <ul class="findings" aria-label="Findings">
    {#each findings as finding, index (finding)}
      <li>
        {#if index > 0}<Divider />{/if}
        <div class="finding"><CheckboxText labelText={finding} /></div>
      </li>
    {/each}
  </ul>
  <div class="toolbar" role="toolbar" aria-label="Actions">
    <Button variant="ghost" tone="base" labelText="Copy" />
    <Button variant="ghost" tone="base" labelText="Paste" />
    <Divider orientation="vertical" element="hr" />
    <Button variant="ghost" tone="danger" labelText="Delete" />
  </div>
  <div class="centred"><span>Centred</span><Divider /><span>grid</span></div>
</div>

<style>
  .divider-review { display: grid; gap: var(--stylos-dimension-gap-g-3_000); inline-size: 360px; }
  .findings { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
  .finding { padding-block: var(--stylos-dimension-gap-g-1_000); }
  .centred { display: grid; justify-items: center; gap: var(--stylos-dimension-gap-g-1_000); }
  .toolbar { display: flex; align-items: center; gap: var(--stylos-dimension-gap-g-0_500); }
</style>

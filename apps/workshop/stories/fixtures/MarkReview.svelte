<script lang="ts">
  import { Button, ButtonIcon, Icon, Mark } from "@stylos/ui";
</script>

<!-- A product's own shapes. Not a real service's logo: two made-up drawings. -->
{#snippet service()}
  <!-- Exported with its own black paint, as an attribute and as an inline
       style; inherit repaints both in the text colour and leaves none alone. -->
  <Mark viewBox="0 0 16 16"><path fill="#000" d="M8 1 15 8 8 15 1 8Z" /><circle style="fill: #000" cx="8" cy="8" r="2" /><circle fill="none" style="stroke:#000" cx="8" cy="8" r="4" /></Mark>
{/snippet}
{#snippet brand()}
  <Mark color="own" viewBox="0 0 32 16"><circle cx="8" cy="8" r="7" fill="#f97316" /><rect x="18" y="1" width="14" height="14" rx="3" fill="#2563eb" /></Mark>
{/snippet}
{#snippet system()}<Icon name="arrow_forward" />{/snippet}

<div class="mark-review">
  <Button variant="base" tone="primary" labelText="Open the pull request" hasLeadingIcon leadingIcon={service} />
  <Button variant="outline" tone="base" labelText="System icon" hasLeadingIcon leadingIcon={system} />
  <Button variant="outline" tone="base" labelText="Own colours" hasLeadingIcon leadingIcon={brand} />
  <ButtonIcon variant="ghost" tone="base" accessibleName="Open on the service" icon={service} />
</div>

<style>
  .mark-review { display: flex; flex-wrap: wrap; align-items: center; gap: var(--stylos-dimension-gap-g-1_000); }
</style>

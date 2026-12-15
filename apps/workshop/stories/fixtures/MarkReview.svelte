<script lang="ts">
  import { Button, ButtonIcon, Icon, Mark } from "@stylos/ui";
</script>

<!-- A product's own shape, not a real service's logo. The same drawing twice. -->
{#snippet own()}
  <Mark viewBox="0 0 32 16"><circle cx="8" cy="8" r="7" fill="#f97316" /><rect x="18" y="1" width="14" height="14" rx="3" fill="#2563eb" /></Mark>
{/snippet}
{#snippet passed()}
  <Mark currentColor viewBox="0 0 32 16"><circle cx="8" cy="8" r="7" fill="#f97316" /><rect x="18" y="1" width="14" height="14" rx="3" fill="#2563eb" /></Mark>
{/snippet}
{#snippet system()}<Icon name="arrow_forward" />{/snippet}

<div class="mark-review">
  <Button variant="outline" tone="base" labelText="Own colours" hasLeadingIcon leadingIcon={own} />
  <Button variant="outline" tone="base" labelText="currentColor" hasLeadingIcon leadingIcon={passed} />
  <Button variant="base" tone="primary" labelText="currentColor" hasLeadingIcon leadingIcon={passed} />
  <Button variant="outline" tone="danger" labelText="currentColor" hasLeadingIcon leadingIcon={passed} />
  <Button variant="outline" tone="base" labelText="System icon" hasLeadingIcon leadingIcon={system} />
  <ButtonIcon variant="ghost" tone="base" accessibleName="Open on the service" icon={passed} />
</div>

<style>
  .mark-review { display: flex; flex-wrap: wrap; align-items: center; gap: var(--stylos-dimension-gap-g-1_000); }
</style>

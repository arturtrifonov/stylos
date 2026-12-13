<script lang="ts">
  import { Modal, Button, Icon, InputText } from "@stylos/ui";
  // Every footer button takes tone, state and icons; width takes any CSS width.
  let refetch = $state(false);
  let rename = $state(false);
  let name = $state("");
  let width = $state("720px");
</script>

{#snippet warning()}<Icon name="warning" />{/snippet}
{#snippet forward()}<Icon name="arrow_forward" />{/snippet}

<div class="modal-footer-demo">
  <Button labelText="Fetch the ticket again" onclick={() => { refetch = true; }} />
  <Button labelText="Rename" variant="outline" tone="base" onclick={() => { rename = true; }} />
  <InputText labelText="Rename width" bind:value={width} />
</div>

<Modal bind:isOpen={refetch} size="extra small" headingText="Fetch the ticket again?"
  primaryButtonText="Fetch again" primaryButtonTone="warning"
  hasPrimaryButtonLeadingIcon primaryButtonLeadingIcon={warning}
  onprimaryclick={() => { refetch = false; }}>
  <p class="stylos-text-base-extra-small" style:margin="0">Your edits to the description are replaced.</p>
</Modal>

<!-- A form: a stray click on the backdrop must not lose what was typed. -->
<Modal bind:isOpen={rename} size="small" {width} closeOnBackdropClick={false} headingText="Rename workspace"
  primaryButtonText="Rename" primaryButtonState={name.trim() ? "default" : "disabled"}
  hasTertiaryButton tertiaryButtonText="Naming rules" hasTertiaryButtonTrailingIcon tertiaryButtonTrailingIcon={forward}
  onprimaryclick={() => { rename = false; }}>
  <InputText size="small" labelText="New name" bind:value={name} />
</Modal>

<style>
  .modal-footer-demo { display: flex; flex-wrap: wrap; align-items: end; gap: var(--stylos-dimension-gap-g-1_500); }
</style>

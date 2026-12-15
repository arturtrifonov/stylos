<script lang="ts">
  import { Button, Uploader } from "@stylos/ui";
  let serverError = $state("");
  let silentError = $state(false);
  let locked = $state(false);
  let changes = $state(0);
  let resets = $state(false);
  function onchange(event: Event) {
    changes += 1;
    if (resets) (event.currentTarget as HTMLInputElement).form?.reset();
  }
</script>

<div class="uploader-form-review">
  <form aria-label="Attachments" onsubmit={event => event.preventDefault()}>
    <fieldset disabled={locked}>
      <Uploader name="files" accept="image/png" descriptionText="PNG"
        validation={serverError || silentError ? "error" : "off"} errorText={serverError} {onchange} />
    </fieldset>
    <Button type="reset" variant="ghost" tone="base" labelText="Reset" />
  </form>
  <Uploader descriptionText="Any file" />
  <div class="controls">
    <Button variant="outline" tone="base" size="small" labelText="Server error" onclick={() => { serverError = "The server refused the last file."; }} />
    <Button variant="outline" tone="base" size="small" labelText="Clear error" onclick={() => { serverError = ""; silentError = false; }} />
    <Button variant="outline" tone="base" size="small" labelText="Error without text" onclick={() => { silentError = true; }} />
    <Button variant="outline" tone="base" size="small" labelText="Lock" onclick={() => { locked = !locked; }} />
    <Button variant="outline" tone="base" size="small" labelText="Reset in onchange" onclick={() => { resets = !resets; }} />
  </div>
  <output data-testid="changes">{changes}</output>
</div>

<style>
  .uploader-form-review { display: grid; gap: var(--stylos-dimension-gap-g-2_000); inline-size: 480px; }
  fieldset { margin: 0; padding: 0; border: 0; }
  .controls { display: flex; flex-wrap: wrap; gap: var(--stylos-dimension-gap-g-1_000); }
</style>

<script lang="ts">
  import { Uploader } from "@stylos/ui";
  let added: string[] = $state([]);
  function onchange(event: Event) {
    added = Array.from((event.currentTarget as HTMLInputElement).files ?? []).map(file => file.name);
  }
</script>

<div class="uploader-review">
  <Uploader accept="image/png,image/jpeg,.webp,image/gif" maxSize={1000} maxCount={2} name="attachments"
    descriptionText="PNG, JPEG, WebP or GIF, up to 1 KB, two at a time" {onchange} />
  <output data-testid="added">{added.join(", ")}</output>
  <Uploader hasButton dropText="Drag and drop files here" browseText="Choose files" accept="image/*" />
  <Uploader state="disabled" />
  <Uploader validation="error" errorText="The server refused the last file." />
</div>

<style>
  .uploader-review { display: grid; gap: var(--stylos-dimension-gap-g-2_000); inline-size: 480px; }
</style>

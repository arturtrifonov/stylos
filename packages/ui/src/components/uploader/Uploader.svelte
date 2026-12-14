<script lang="ts">
  // Uploader — docs/components/registry/uploader.yaml. A native file input
  // inside a drop zone. Without a button the zone is the input's label, so a
  // click anywhere or the keyboard on the focused input opens the picker; with
  // one, the Button opens it and the input stays out of the tab order. Every
  // file, dropped or chosen, passes checkFiles before the product sees it: the
  // input is left holding only the accepted files, then onchange runs.
  import Icon from "../icon/Icon.svelte";
  import Button from "../button/Button.svelte";
  import { checkFiles, type UploaderRejection } from "../../behaviors/uploader.ts";
  import "./uploader.css";
  import type { UploaderProps } from "./props.ts";

  let {
    state: availability = "default", validation = "off", hasButton = false, hasIcon = true, icon,
    dropText = "Drag and drop or", browseText = "choose files", descriptionText = "PNG, JPEG, WebP or GIF",
    errorText = "", typeErrorText = "Some files were not added: this type is not accepted.",
    sizeErrorText = "Some files were not added: they are larger than the limit.",
    countErrorText = "Some files were not added: there were too many.",
    accept = "", maxSize = 0, maxCount = 0, id, name, form, onchange,
  }: UploaderProps = $props();

  const uid = $props.id();
  const lineId = `${uid}-line`;
  const messageId = `${uid}-message`;
  const disabled = $derived(availability === "disabled");
  let input: HTMLInputElement | undefined = $state();
  let rejection: UploaderRejection | null = $state(null);
  let dragDepth = $state(0);

  const productError = $derived(validation === "error" && errorText !== "");
  const message = $derived(productError ? errorText
    : rejection === "type" ? typeErrorText : rejection === "size" ? sizeErrorText
    : rejection === "count" ? countErrorText : descriptionText);
  const invalid = $derived(productError || rejection !== null);

  // The files the input held after the last accepted change. When every file
  // in a drop or a choice is turned away, the input goes back to these, so
  // what the product shows and what a form submits stay the same.
  let held: File[] = [];

  // Leave the input holding only the accepted files, then tell the product.
  function take(files: FileList | File[], event: Event) {
    const result = checkFiles(Array.from(files), { accept, maxSize, maxCount });
    rejection = result.rejection;
    if (!input) return;
    const fresh = result.accepted.length > 0;
    const kept = new DataTransfer();
    for (const file of fresh ? result.accepted : held) kept.items.add(file);
    input.files = kept.files;
    if (!fresh) return;
    held = result.accepted;
    if (event.type === "change") onchange?.(event);
    else {
      const change = new Event("change", { bubbles: true });
      Object.defineProperty(change, "currentTarget", { value: input });
      onchange?.(change);
    }
  }

  function picked(event: Event) {
    event.stopPropagation();
    take((event.currentTarget as HTMLInputElement).files ?? [], event);
  }

  // A drop the zone does not take must still be prevented, or the browser
  // opens the file in place of the page.
  function over(event: DragEvent) {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = disabled ? "none" : "copy";
  }
  function enter(event: DragEvent) {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    if (!disabled) dragDepth += 1;
  }
  function leave() { dragDepth = Math.max(0, dragDepth - 1); }
  function drop(event: DragEvent) {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    dragDepth = 0;
    if (!disabled) take(event.dataTransfer.files, event);
  }
</script>

{#snippet content()}
  {#if hasIcon}{#if icon}{@render icon()}{:else}<Icon name="attach_file" />{/if}{/if}
  <span class="stylos-uploader-text">
    <span class="stylos-uploader-line" id={lineId}>{dropText}{#if !hasButton}
      {" "}<span class="stylos-uploader-browse">{browseText}</span>{/if}</span>
    {#if message}<span class="stylos-uploader-message" id={messageId}
      data-invalid={invalid} aria-live="polite">{message}</span>{/if}
  </span>
{/snippet}

{#snippet field(tabindex: number | undefined)}
  <input bind:this={input} class="stylos-uploader-input" type="file" {id} {name} {form} {tabindex}
    accept={accept || undefined} multiple={maxCount !== 1} {disabled}
    aria-labelledby={lineId} aria-describedby={message ? messageId : undefined}
    aria-invalid={invalid || undefined} aria-hidden={hasButton || undefined} onchange={picked} />
{/snippet}

{#if hasButton}
  <div class="stylos-uploader" data-state={availability} data-validation={validation} data-has-button="true"
    data-invalid={invalid} data-drag-over={dragDepth > 0}
    role="group" aria-labelledby={lineId}
    ondragenter={enter} ondragover={over} ondragleave={leave} ondrop={drop}>
    {@render field(-1)}
    {@render content()}
    <Button variant="outline" tone="base" size="small" state={availability} labelText={browseText}
      descriptionIds={message ? `${lineId} ${messageId}` : lineId} onclick={() => input?.click()} />
  </div>
{:else}
  <label class="stylos-uploader" data-state={availability} data-validation={validation} data-has-button="false"
    data-invalid={invalid} data-drag-over={dragDepth > 0}
    ondragenter={enter} ondragover={over} ondragleave={leave} ondrop={drop}>
    {@render field(undefined)}
    {@render content()}
  </label>
{/if}

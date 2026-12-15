<script lang="ts">
  // Uploader — docs/components/registry/uploader.yaml. A native file input
  // inside a drop zone. Without a button the zone is the input's label, so a
  // click anywhere or the keyboard on the focused input opens the picker; with
  // one, the Button opens it and the input stays out of the tab order. Every
  // file, dropped or chosen, passes checkFiles before the product sees it: the
  // input is left holding only the accepted files, then onchange runs.
  import { untrack } from "svelte";
  import Icon from "../icon/Icon.svelte";
  import Button from "../button/Button.svelte";
  import { checkFiles, droppedFiles, type UploaderRejection } from "../../behaviors/uploader.ts";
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

  // One line carries the newest reason. A rejection stands over the product's
  // error, and an error the product reports after it takes the line back.
  const productText = $derived(validation === "error" ? errorText : "");
  $effect.pre(() => {
    if (productText) untrack(() => { rejection = null; });
  });
  const message = $derived(rejection === "type" ? typeErrorText : rejection === "size" ? sizeErrorText
    : rejection === "count" ? countErrorText : productText || descriptionText);
  const messageInvalid = $derived(rejection !== null || productText !== "");
  const invalid = $derived(validation === "error" || rejection !== null);

  // The files the input held before the picker replaced them. When every
  // chosen file is turned away, the input goes back to these, so what the
  // product shows and what a form submits stay the same. Read again each time
  // the picker opens, because the product may have cleared the input since.
  let held: File[] = [];
  // True while the product handles a change, which may include a reset.
  let reporting = false;
  function hold() { held = Array.from(input?.files ?? []); }
  function setFiles(files: File[]) {
    const kept = new DataTransfer();
    for (const file of files) kept.items.add(file);
    if (input) input.files = kept.files;
  }

  // Leave the input holding only the accepted files, then tell the product.
  function take(files: File[], event: Event, hasFolder = false) {
    const result = checkFiles(files, { accept, maxSize, maxCount });
    rejection = hasFolder ? "type" : result.rejection;
    if (!input) return;
    if (result.accepted.length === 0) {
      // A drop has not touched the input; the picker already has.
      if (event.type === "change") setFiles(held);
      return;
    }
    setFiles(result.accepted);
    held = result.accepted;
    let change = event;
    if (event.type !== "change") {
      change = new Event("change", { bubbles: true });
      Object.defineProperty(change, "currentTarget", { value: input });
    }
    reporting = true;
    try { onchange?.(change); } finally { reporting = false; }
  }

  function picked(event: Event) {
    event.stopPropagation();
    take(Array.from((event.currentTarget as HTMLInputElement).files ?? []), event);
  }

  // Native reset empties the input; the rejection goes with the files. A reset
  // the product makes inside onchange only empties the input: the rejection
  // comes from that same change, and nobody has read it yet.
  $effect(() => {
    const field = input;
    if (!field) return;
    // A reset event does not leave a shadow root.
    const roots = new Set<Node>([field.ownerDocument, field.getRootNode()]);
    let timer: ReturnType<typeof setTimeout> | undefined;
    function reset(event: Event) {
      if (event.target !== field!.form) return;
      const ownChange = reporting;
      // Wait for the next task so later form listeners can cancel the reset.
      timer = setTimeout(() => {
        if (event.defaultPrevented) return;
        held = [];
        if (!ownChange) rejection = null;
      }, 0);
    }
    for (const root of roots) root.addEventListener("reset", reset, true);
    return () => {
      clearTimeout(timer);
      for (const root of roots) root.removeEventListener("reset", reset, true);
    };
  });

  // The native state, so a disabled fieldset counts as well as the property.
  function blocked() { return input?.matches(":disabled") ?? disabled; }

  // A drop the zone does not take must still be prevented, or the browser
  // opens the file in place of the page.
  function over(event: DragEvent) {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = blocked() ? "none" : "copy";
  }
  function enter(event: DragEvent) {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    if (!blocked()) dragDepth += 1;
  }
  function leave() { dragDepth = Math.max(0, dragDepth - 1); }
  function drop(event: DragEvent) {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    dragDepth = 0;
    if (blocked()) return;
    const { files, hasFolder } = droppedFiles(event.dataTransfer);
    take(files, event, hasFolder);
  }
</script>

{#snippet content()}
  {#if hasIcon}{#if icon}{@render icon()}{:else}<Icon name="attach_file" />{/if}{/if}
  <span class="stylos-uploader-text">
    <span class="stylos-uploader-line" id={lineId}>{dropText}{#if !hasButton}
      {" "}<span class="stylos-uploader-browse">{browseText}</span>{/if}</span>
    {#if message}<span class="stylos-uploader-message" id={messageId}
      data-invalid={messageInvalid} aria-live="polite">{message}</span>{/if}
  </span>
{/snippet}

{#snippet field(tabindex: number | undefined)}
  <input bind:this={input} class="stylos-uploader-input" type="file" {id} {name} {form} {tabindex}
    accept={accept || undefined} multiple={maxCount !== 1} {disabled}
    aria-labelledby={lineId} aria-describedby={message ? messageId : undefined}
    aria-invalid={invalid || undefined} aria-hidden={hasButton || undefined} onclick={hold} onchange={picked} />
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

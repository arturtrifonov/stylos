<script module lang="ts">
  import { defineMeta } from "@storybook/addon-svelte-csf";
  import { expect, waitFor } from "storybook/test";
  import { Uploader } from "@stylos/ui";
  import UploaderReview from "./fixtures/UploaderReview.svelte";
  import UploaderFormReview from "./fixtures/UploaderFormReview.svelte";

  const { Story } = defineMeta({ id: "components-uploader", title: "Components/Uploader/Uploader", component: Uploader });

  const file = (name: string, type: string, size = 10) => new File([new Uint8Array(size)], name, { type });
  function drag(target: Element, type: string, files: File[] = []) {
    const data = new DataTransfer();
    for (const item of files) data.items.add(item);
    const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data });
    target.dispatchEvent(event);
    return event;
  }
  function dropFiles(target: Element, files: File[]) {
    drag(target, "dragenter", files);
    drag(target, "dragover", files);
    return drag(target, "drop", files);
  }
  // The picker: its click, the browser replacing the files, then change.
  function pickFiles(input: HTMLInputElement, files: File[]) {
    input.addEventListener("click", event => event.preventDefault(), { once: true });
    input.click();
    const data = new DataTransfer();
    for (const item of files) data.items.add(item);
    input.files = data.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  const names = (input: HTMLInputElement) => Array.from(input.files!).map(item => item.name).join(", ");
</script>

<Story name="Dropping and checking" play={async ({ canvasElement }) => {
  const [zone, withButton, disabled, failed] = canvasElement.querySelectorAll<HTMLElement>(".stylos-uploader");
  const input = zone.querySelector<HTMLInputElement>("input[type=file]")!;
  const added = canvasElement.querySelector<HTMLOutputElement>("[data-testid=added]")!;
  const message = () => zone.querySelector<HTMLElement>(".stylos-uploader-message")!;

  // The zone is the input's label; the input is named by the line and described by the types.
  await expect(zone.localName).toBe("label");
  await expect(input.multiple).toBe(true);
  await expect(input.accept).toBe("image/png,image/jpeg,.webp,image/gif");
  await expect(document.getElementById(input.getAttribute("aria-labelledby")!)!.textContent!.replace(/\s+/g, " ").trim()).toBe("Drag and drop or choose files");
  await expect(input.getAttribute("aria-describedby")).toBe(message().id);
  await expect(getComputedStyle(zone).borderTopStyle).toBe("dashed");

  // A file dragged over turns the line solid.
  drag(zone, "dragenter", [file("a.png", "image/png")]);
  await waitFor(() => expect(zone.dataset.dragOver).toBe("true"));
  await expect(getComputedStyle(zone).borderTopStyle).toBe("solid");
  drag(zone, "dragleave");
  await waitFor(() => expect(zone.dataset.dragOver).toBe("false"));

  // An accepted drop reaches the product through the input.
  const accepted = dropFiles(zone, [file("one.png", "image/png"), file("two.webp", "")]);
  await expect(accepted.defaultPrevented).toBe(true);
  await waitFor(() => expect(added.textContent).toBe("one.png, two.webp"));
  await expect(input.files!.length).toBe(2);
  await expect(message().textContent).toBe("PNG, JPEG, WebP or GIF, up to 1 KB, two at a time");

  // A type it does not take is turned away, and the reason replaces the description.
  dropFiles(zone, [file("brief.pdf", "application/pdf")]);
  await waitFor(() => expect(message().textContent).toBe("Some files were not added: this type is not accepted."));
  await expect(zone.dataset.invalid).toBe("true");
  await expect(input.getAttribute("aria-invalid")).toBe("true");
  await expect(added.textContent).toBe("one.png, two.webp");
  // The input keeps the files it held, so a form submits what the product shows.
  await expect(Array.from(input.files!).map(f => f.name).join(", ")).toBe("one.png, two.webp");
  // The same when the picker returns only a file it does not take.
  const picked = new DataTransfer();
  picked.items.add(file("notes.txt", "text/plain"));
  input.files = picked.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await waitFor(() => expect(Array.from(input.files!).map(f => f.name).join(", ")).toBe("one.png, two.webp"));
  await expect(added.textContent).toBe("one.png, two.webp");

  // Over the size limit, and past the count, the files that pass are still added.
  dropFiles(zone, [file("big.png", "image/png", 5000), file("small.png", "image/png")]);
  await waitFor(() => expect(message().textContent).toBe("Some files were not added: they are larger than the limit."));
  await expect(added.textContent).toBe("small.png");
  dropFiles(zone, [file("1.png", "image/png"), file("2.png", "image/png"), file("3.png", "image/png")]);
  await waitFor(() => expect(message().textContent).toBe("Some files were not added: there were too many."));
  await expect(added.textContent).toBe("1.png, 2.png");

  // With a button, the Button opens the picker and the input leaves the tab order.
  const button = withButton.querySelector("button")!;
  await expect(button.textContent).toBe("Choose files");
  await expect(withButton.querySelector("input")!.tabIndex).toBe(-1);

  // Disabled takes no drop but still stops the browser opening the file.
  const ignored = dropFiles(disabled, [file("x.png", "image/png")]);
  await expect(ignored.defaultPrevented).toBe(true);
  await expect(disabled.querySelector<HTMLInputElement>("input")!.files!.length).toBe(0);
  await expect(disabled.querySelector<HTMLInputElement>("input")!.disabled).toBe(true);

  // The product's own error.
  await expect(failed.querySelector(".stylos-uploader-message")!.textContent).toBe("The server refused the last file.");
  await expect(failed.dataset.invalid).toBe("true");
}}>
  {#snippet template()}<UploaderReview />{/snippet}
</Story>

<Story name="In a form" play={async ({ canvasElement }) => {
  const [zone, any] = canvasElement.querySelectorAll<HTMLElement>(".stylos-uploader");
  const input = zone.querySelector<HTMLInputElement>("input[type=file]")!;
  const form = canvasElement.querySelector("form")!;
  const changes = canvasElement.querySelector<HTMLOutputElement>("[data-testid=changes]")!;
  const message = () => zone.querySelector<HTMLElement>(".stylos-uploader-message")!;
  const press = (label: string) => Array.from(canvasElement.querySelectorAll("button")).find(button => button.textContent!.trim() === label)!.click();
  const png = (name: string) => file(name, "image/png");
  const pdf = file("brief.pdf", "application/pdf");
  const typeError = "Some files were not added: this type is not accepted.";

  // Reset empties the field and clears the rejection; a file turned away later brings nothing back.
  dropFiles(zone, [png("one.png"), pdf]);
  await waitFor(() => expect(message().textContent).toBe(typeError));
  await expect(names(input)).toBe("one.png");
  press("Reset");
  await waitFor(() => expect(message().textContent).toBe("PNG"));
  await expect(input.hasAttribute("aria-invalid")).toBe(false);
  dropFiles(zone, [pdf]);
  await waitFor(() => expect(message().textContent).toBe(typeError));
  await expect(names(input)).toBe("");
  pickFiles(input, [pdf]);
  await expect(names(input)).toBe("");
  await expect((new FormData(form).get("files") as File).name).toBe("");

  // A product that empties the form while handling the files keeps the reason a file was turned away.
  press("Reset in onchange");
  dropFiles(zone, [png("one.png"), pdf]);
  await new Promise(resolve => setTimeout(resolve, 50));
  await expect(names(input)).toBe("");
  await expect(message().textContent).toBe(typeError);
  press("Reset in onchange");

  // A cancelled reset changes nothing.
  form.addEventListener("reset", event => event.preventDefault(), { once: true });
  press("Reset");
  await new Promise(resolve => setTimeout(resolve, 50));
  await expect(message().textContent).toBe(typeError);

  // The same after the product clears the input itself; a choice turned away keeps what is there.
  dropFiles(zone, [png("two.png")]);
  await waitFor(() => expect(message().textContent).toBe("PNG"));
  pickFiles(input, [pdf]);
  await expect(names(input)).toBe("two.png");
  input.value = "";
  pickFiles(input, [pdf]);
  await expect(names(input)).toBe("");
  dropFiles(zone, [pdf]);
  await expect(names(input)).toBe("");

  // The newest reason is shown: the server's, then the rejection, then the server's again.
  press("Server error");
  await waitFor(() => expect(message().textContent).toBe("The server refused the last file."));
  dropFiles(zone, [pdf]);
  await waitFor(() => expect(message().textContent).toBe(typeError));
  press("Clear error");
  await waitFor(() => expect(zone.dataset.validation).toBe("off"));
  await expect(message().textContent).toBe(typeError);
  press("Server error");
  await waitFor(() => expect(message().textContent).toBe("The server refused the last file."));

  // An error without text marks the field and leaves the description as it is.
  press("Clear error");
  await waitFor(() => expect(message().textContent).toBe("PNG"));
  press("Error without text");
  await waitFor(() => expect(input.getAttribute("aria-invalid")).toBe("true"));
  await expect(zone.dataset.invalid).toBe("true");
  await expect(message().textContent).toBe("PNG");
  await expect(message().dataset.invalid).toBe("false");
  press("Clear error");
  await waitFor(() => expect(input.hasAttribute("aria-invalid")).toBe(false));

  // A disabled fieldset takes no drop, and the zone looks disabled.
  const before = changes.textContent;
  press("Lock");
  await waitFor(() => expect(input.matches(":disabled")).toBe(true));
  const ignored = dropFiles(zone, [png("three.png")]);
  await expect(ignored.defaultPrevented).toBe(true);
  await expect(zone.dataset.dragOver).toBe("false");
  await expect(names(input)).toBe("");
  await expect(changes.textContent).toBe(before);
  await expect(getComputedStyle(zone).cursor).not.toBe("pointer");
  press("Lock");
  await waitFor(() => expect(input.matches(":disabled")).toBe(false));
  await expect(getComputedStyle(zone).cursor).toBe("pointer");

  // A folder is not a file, whatever accept says.
  const data = new DataTransfer();
  data.items.add(file("photos", ""));
  const folder = new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: data });
  const transfer = { types: ["Files"], files: data.files, items: [{ kind: "file", webkitGetAsEntry: () => ({ isDirectory: true }), getAsFile: () => data.files[0] }] };
  Object.defineProperty(folder, "dataTransfer", { value: transfer });
  any.dispatchEvent(folder);
  await waitFor(() => expect(any.querySelector(".stylos-uploader-message")!.textContent).toBe(typeError));
  await expect(any.querySelector("input")!.files!.length).toBe(0);
}}>
  {#snippet template()}<UploaderFormReview />{/snippet}
</Story>

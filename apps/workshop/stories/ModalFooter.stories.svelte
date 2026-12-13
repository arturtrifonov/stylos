<script module lang="ts">
  import { defineMeta } from "@storybook/addon-svelte-csf";
  import { expect, userEvent, waitFor, within } from "storybook/test";
  import Example from "./fixtures/ModalFooter.svelte";
  const { Story } = defineMeta({ id: "components-modal", title: "Components/Modal/Modal", component: Example });
  // A press on the dialog element itself is a press on the backdrop: the host
  // covers the viewport and the panel sits inside it.
  function pressBackdrop(dialog: HTMLElement) {
    dialog.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }));
    dialog.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
  }
</script>

<Story name="Footer and width" play={async ({ canvasElement }) => {
  const page = within(canvasElement.ownerDocument.body);
  // A warning answer with a leading mark.
  await userEvent.click(page.getByRole("button", { name: "Fetch the ticket again" }));
  const fetch = await page.findByRole("button", { name: "Fetch again" });
  await expect(fetch.dataset.tone).toBe("warning");
  await expect(fetch.dataset.variant).toBe("base");
  await expect(fetch.firstElementChild?.tagName).toBe("svg");
  await userEvent.click(fetch);
  await waitFor(() => expect(page.queryByRole("dialog", { name: "Fetch the ticket again?" })).toBeNull());

  // The answer stays disabled until it can mean something; width is any CSS width.
  await userEvent.click(page.getByRole("button", { name: "Rename" }));
  const dialog = await page.findByRole("dialog", { name: "Rename workspace" });
  const rename = within(dialog).getByRole("button", { name: "Rename" });
  await expect(rename).toBeDisabled();
  // 720 overrides small's 500 default; only the viewport caps it.
  const host = getComputedStyle(dialog);
  const room = dialog.clientWidth - parseFloat(host.paddingLeft) - parseFloat(host.paddingRight);
  // offsetWidth: the entry motion scales the panel, layout width does not move.
  await expect(dialog.querySelector<HTMLElement>(".stylos-window")!.offsetWidth).toBeCloseTo(Math.min(720, room), 0);
  await expect(within(dialog).getByRole("button", { name: "Naming rules" }).lastElementChild?.tagName).toBe("svg");
  await userEvent.type(within(dialog).getByRole("textbox", { name: "New name" }), "Studio");
  await expect(rename).toBeEnabled();
  await userEvent.click(rename);
}} />

<Story name="Backdrop" play={async ({ canvasElement }) => {
  const page = within(canvasElement.ownerDocument.body);
  await userEvent.click(page.getByRole("button", { name: "Fetch the ticket again" }));
  const confirm = await page.findByRole("dialog", { name: "Fetch the ticket again?" });
  // The page behind is dimmed by the backdrop colour.
  await expect(getComputedStyle(confirm, "::backdrop").backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
  // A press that starts inside the panel and ends on the backdrop does not close.
  confirm.querySelector(".stylos-window")!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }));
  confirm.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
  await expect(confirm).toHaveAttribute("open");
  pressBackdrop(confirm);
  await waitFor(() => expect(confirm).not.toHaveAttribute("open"));

  // A form turns it off.
  await userEvent.click(page.getByRole("button", { name: "Rename" }));
  const form = await page.findByRole("dialog", { name: "Rename workspace" });
  pressBackdrop(form);
  await new Promise(resolve => setTimeout(resolve, 400));
  await expect(form).toHaveAttribute("open");
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(form).not.toHaveAttribute("open"));
}} />

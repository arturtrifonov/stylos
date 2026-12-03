<script module lang="ts">
  import { defineMeta } from "@storybook/addon-svelte-csf";
  import { expect, userEvent, waitFor, within } from "storybook/test";
  import Example from "./fixtures/ModalFooter.svelte";
  const { Story } = defineMeta({ id: "components-modal", title: "Components/Modal/Modal", component: Example });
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

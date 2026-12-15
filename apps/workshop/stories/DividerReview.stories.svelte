<script module lang="ts">
  import { defineMeta } from "@storybook/addon-svelte-csf";
  import { expect } from "storybook/test";
  import { Divider } from "@stylos/ui";
  import DividerReview from "./fixtures/DividerReview.svelte";

  const { Story } = defineMeta({ id: "components-divider", title: "Components/Divider/Divider", component: Divider });
</script>

<Story name="In a list and a toolbar" play={async ({ canvasElement }) => {
  const [first, second, vertical, centred] = canvasElement.querySelectorAll<HTMLElement>(".stylos-divider");
  const list = canvasElement.querySelector<HTMLElement>(".findings")!;
  const toolbar = canvasElement.querySelector<HTMLElement>(".toolbar")!;
  const line = getComputedStyle(first);
  // Between list rows the line is decoration; in the toolbar it is a native separator.
  await expect(first.localName).toBe("span");
  await expect(vertical.localName).toBe("hr");
  await expect(vertical.getAttribute("aria-orientation")).toBe("vertical");
  await expect(vertical.hasAttribute("aria-hidden")).toBe(false);
  // One line of border/secondary at border/width/normal, as the dividers inside components.
  // 1 unit, snapped to whole device pixels as the browser draws borders.
  const dpr = canvasElement.ownerDocument.defaultView!.devicePixelRatio;
  const hairline = Math.max(1, Math.floor(dpr)) / dpr;
  await expect(parseFloat(line.borderTopWidth)).toBeCloseTo(hairline, 2);
  await expect(line.borderTopStyle).toBe("solid");
  await expect(line.marginTop).toBe("0px");
  await expect(first.getBoundingClientRect().height).toBeCloseTo(hairline, 1);
  // Horizontal fills the list's width; vertical fills the toolbar's height.
  await expect(first.getBoundingClientRect().width).toBeCloseTo(list.getBoundingClientRect().width, 1);
  await expect(second.getBoundingClientRect().width).toBeCloseTo(list.getBoundingClientRect().width, 1);
  await expect(vertical.getBoundingClientRect().width).toBeCloseTo(hairline, 1);
  await expect(vertical.getBoundingClientRect().height).toBeCloseTo(toolbar.getBoundingClientRect().height, 1);
  // A grid that centres its items does not shrink the line.
  await expect(centred.getBoundingClientRect().width).toBeCloseTo(centred.parentElement!.getBoundingClientRect().width, 1);
  await expect(getComputedStyle(vertical).borderLeftColor).toBe(line.borderTopColor);
}}>
  {#snippet template()}<DividerReview />{/snippet}
</Story>

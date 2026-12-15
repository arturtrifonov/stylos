<script module lang="ts">
  import { defineMeta } from "@storybook/addon-svelte-csf";
  import { expect } from "storybook/test";
  import { Mark } from "@stylos/ui";
  import MarkReview from "./fixtures/MarkReview.svelte";

  const { Story } = defineMeta({ id: "components-mark", title: "Components/Icon/Mark", component: Mark });
  const SVG = "http://www.w3.org/2000/svg";
</script>

<Story name="In icon slots" play={async ({ canvasElement }) => {
  const [own, passed] = canvasElement.querySelectorAll<SVGSVGElement>(".stylos-mark");
  const icon = canvasElement.querySelector<SVGSVGElement>(".stylos-icon:not(.stylos-mark)")!;
  // The drawing is real SVG, hidden from assistive technology.
  await expect(own.querySelector("circle")!.namespaceURI).toBe(SVG);
  await expect(own.getAttribute("aria-hidden")).toBe("true");
  // It takes the slot exactly as the system Icon in a button of the same size does.
  await expect(own.getBoundingClientRect().width).toBeCloseTo(icon.getBoundingClientRect().width, 1);
  await expect(own.getBoundingClientRect().height).toBeCloseTo(icon.getBoundingClientRect().height, 1);
  // By default the drawing is left alone.
  await expect(getComputedStyle(own).filter).toBe("none");
  await expect(getComputedStyle(own.querySelector("circle")!).fill).toBe("rgb(249, 115, 22)");
  // With currentColor it is flooded with the button's text colour.
  const filter = passed.querySelector("filter")!;
  await expect(getComputedStyle(passed).filter).toContain(filter.id);
  await expect(getComputedStyle(filter.querySelector("feFlood")!).floodColor).toBe(getComputedStyle(passed.closest("button")!).color);
  // An icon-only button is named by its accessible name, not by the shape.
  const iconOnly = canvasElement.querySelectorAll<SVGSVGElement>(".stylos-mark")[4].closest("button")!;
  await expect(iconOnly.getAttribute("aria-label")).toBe("Open on the service");
}}>
  {#snippet template()}<MarkReview />{/snippet}
</Story>

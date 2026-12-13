<script module lang="ts">
  import { defineMeta } from "@storybook/addon-svelte-csf";
  import { expect } from "storybook/test";
  import { Mark } from "@stylos/ui";
  import MarkReview from "./fixtures/MarkReview.svelte";

  const { Story } = defineMeta({ id: "components-mark", title: "Components/Icon/Mark", component: Mark });
  const SVG = "http://www.w3.org/2000/svg";
</script>

<Story name="In icon slots" play={async ({ canvasElement }) => {
  const [inherit, own] = canvasElement.querySelectorAll<SVGSVGElement>(".stylos-mark");
  const icon = canvasElement.querySelector<SVGSVGElement>(".stylos-icon:not(.stylos-mark)")!;
  const button = inherit.closest("button")!;
  // The drawing is real SVG, hidden from assistive technology.
  await expect(inherit.querySelector("path")!.namespaceURI).toBe(SVG);
  await expect(inherit.getAttribute("aria-hidden")).toBe("true");
  // It takes the slot exactly as the system Icon in a button of the same size does.
  await expect(inherit.getBoundingClientRect().width).toBeCloseTo(icon.getBoundingClientRect().width, 1);
  await expect(inherit.getBoundingClientRect().height).toBeCloseTo(icon.getBoundingClientRect().height, 1);
  // Inherit repaints the drawing's own black fill in the button's text colour.
  const text = getComputedStyle(button).color;
  await expect(getComputedStyle(inherit.querySelector("path")!).fill).toBe(text);
  // Paint set by an inline style is repainted too, and a part painted none stays unpainted.
  const [dot, ring] = inherit.querySelectorAll("circle");
  await expect(getComputedStyle(dot).fill).toBe(text);
  await expect(getComputedStyle(ring).stroke).toBe(text);
  await expect(getComputedStyle(ring).fill).toBe("none");
  // Own keeps the drawing's colours.
  await expect(getComputedStyle(own.querySelector("circle")!).fill).toBe("rgb(249, 115, 22)");
  await expect(getComputedStyle(own.querySelector("rect")!).fill).toBe("rgb(37, 99, 235)");
  // An icon-only button is named by its accessible name, not by the shape.
  const iconOnly = canvasElement.querySelectorAll<SVGSVGElement>(".stylos-mark")[2].closest("button")!;
  await expect(iconOnly.getAttribute("aria-label")).toBe("Open on the service");
}}>
  {#snippet template()}<MarkReview />{/snippet}
</Story>

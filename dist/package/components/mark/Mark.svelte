<script lang="ts">
  // Mark — docs/components/registry/mark.yaml. A product's own drawing in an
  // icon slot. It carries the Icon class because the components size and
  // place whatever stands in an icon slot by that class and the icon
  // footprint, so a Mark fits every slot an Icon fits without either knowing
  // the other. With currentColor a filter floods whatever the drawing renders
  // with the text colour; without it the drawing is left alone. Always
  // aria-hidden: naming the control is the consumer's job, as for an Icon.
  import "./mark.css";
  import type { MarkProps } from "./props.js";
  let { currentColor = false, viewBox = "0 0 24 24", children }: MarkProps = $props();
  const uid = $props.id();
  const filterId = `${uid}-current-color`;
</script>

<svg class="stylos-icon stylos-mark" data-current-color={currentColor} {viewBox} aria-hidden="true" focusable="false"
  style:filter={currentColor ? `url(#${filterId})` : undefined}
  xmlns="http://www.w3.org/2000/svg">{#if currentColor}<filter id={filterId} x="0" y="0" width="100%" height="100%"
    color-interpolation-filters="sRGB"><feFlood flood-color="currentColor" /><feComposite operator="in" in2="SourceAlpha" /></filter>{/if}{@render children?.()}</svg>

<script lang="ts">
  // Mark — docs/components/registry/mark.yaml. A product's own drawing in an
  // icon slot. It carries the Icon class because the components size and
  // place whatever stands in an icon slot by that class and the icon
  // footprint, so a Mark fits every slot an Icon fits without either knowing
  // the other. Always aria-hidden: naming the control is the consumer's job,
  // as for an Icon.
  import "../icon/icon.css";
  import "./mark.css";
  import type { MarkProps } from "./props.ts";
  let { color = "inherit", viewBox = "0 0 24 24", children }: MarkProps = $props();
</script>

<svg class="stylos-icon stylos-mark" data-color={color} {viewBox} aria-hidden="true" focusable="false"
  xmlns="http://www.w3.org/2000/svg">{@render children?.()}</svg>

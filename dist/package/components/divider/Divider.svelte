<script lang="ts">
  // Divider — docs/components/registry/divider.yaml. A native <hr>, so the
  // separator role comes from the element; only the vertical orientation is
  // stated, because a separator is horizontal unless it says otherwise.
  import "./divider.css";
  import type { DividerProps } from "./props.js";
  let { orientation = "horizontal" }: DividerProps = $props();
</script>

<hr class="stylos-divider" data-orientation={orientation}
  aria-orientation={orientation === "vertical" ? "vertical" : undefined} />

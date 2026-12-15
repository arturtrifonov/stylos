<script lang="ts">
  // Divider — docs/components/registry/divider.yaml. The class draws the line;
  // the element says what it means. A span is decoration. An hr keeps its
  // native separator role, and only the vertical orientation is stated,
  // because a separator is horizontal unless it says otherwise.
  import "./divider.css";
  import type { DividerProps } from "./props.js";
  let { orientation = "horizontal", element = "span" }: DividerProps = $props();
</script>

{#if element === "hr"}
  <hr class="stylos-divider" data-orientation={orientation}
    aria-orientation={orientation === "vertical" ? "vertical" : undefined} />
{:else}
  <span class="stylos-divider" data-orientation={orientation}></span>
{/if}

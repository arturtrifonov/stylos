<script lang="ts">
  import { nameTooltip } from "../../behaviors/tooltip.ts";
  import "./button-icon.css";
  import type { ButtonIconProps } from "./props.ts";

  let {
    variant = "base", tone = "primary", size = "medium", state = "default", icon,
    accessibleName = "", type = "button", id, name = "", value = "", form = "",
    descriptionIds = "", onclick,
  }: ButtonIconProps = $props();
  const tooltipId = $props.id();
</script>

<button
  {type}
  {id}
  name={name || undefined}
  {value}
  form={form || undefined}
  aria-label={accessibleName || undefined}
  aria-describedby={descriptionIds || undefined}
  {onclick}
  class={`stylos-button-icon stylos-button-${variant}`}
  data-surface-layer={variant === "ghost" ? "0" : "1"}
  data-surface-attachment="in-layout"
  data-variant={variant}
  data-tone={tone}
  data-size={size}
  data-state={state}
  disabled={state === "disabled"}
  use:nameTooltip={{ id: tooltipId, text: accessibleName, size }}
>{@render icon?.()}</button>

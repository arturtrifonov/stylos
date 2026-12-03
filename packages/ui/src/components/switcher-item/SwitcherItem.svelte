<script lang="ts">
  import { getContext } from "svelte";
  import { switcherContext, type SelectionContext } from "../../internal/selection-context.ts";
  import Badge from "../badge/Badge.svelte";
  import "./switcher-item.css";
  import type { SwitcherItemProps } from "./props.ts";
  let { size = "medium", tone = "base", state = "default", value = "option", labelText = "Option",
    hasBadge = false, numberText = "1", hasLeadingIcon = false, leadingIcon,
    hasTrailingIcon = false, trailingIcon }: SwitcherItemProps = $props();
  const group = getContext<SelectionContext | undefined>(switcherContext);
  const actualSize = $derived(group?.size() ?? size);
  const actualTone = $derived(group?.tone?.() ?? tone);
  const selected = $derived(group?.value() === value);
  // A disabled Switcher disables its radios through the fieldset, not this item's state.
  const disabled = $derived(state === "disabled" || (group?.disabled?.() ?? false));
  // The Badge follows the label colour: inverted on the bold selected surface,
  // the group tone when unselected, disabled with the segment.
  const badgeTone = $derived(disabled ? "disabled" : selected ? "inverted" : actualTone);
  const leading = $derived(hasLeadingIcon ? leadingIcon : undefined);
  const trailing = $derived(hasTrailingIcon ? trailingIcon : undefined);
</script>

<label class="stylos-switcher-item" data-size={actualSize} data-tone={actualTone} data-state={state}
  data-leading-icon={leading ? "" : undefined} data-trailing-icon={trailing ? "" : undefined}>
  <input type="radio" name={group?.name?.()} form={group?.form?.()} {value} checked={selected}
    disabled={state === "disabled"} onchange={event => group?.select(value, event)} />
  {@render leading?.()}{labelText}{#if hasBadge}<Badge size={actualSize} {numberText}
    tone={badgeTone} />{/if}{@render trailing?.()}
</label>

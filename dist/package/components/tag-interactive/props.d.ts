import type { Snippet } from "svelte";
export type TagInteractiveProps = {
    /** Semantic colour role; it does not assign a business action. */
    tone?: "base" | "primary" | "warning" | "danger" | "success";
    /** Fixed band height with matching type, padding, gaps and icon slots. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** CSS uppercase and wider tracking, or the label exactly as written. */
    textCase?: "uppercase" | "original";
    /** Native availability. The browser derives hover, press and keyboard focus; disabled also applies through a disabled fieldset. */
    state?: "default" | "disabled";
    /** Native button form behaviour; button does not submit by default. */
    type?: "button" | "submit" | "reset";
    /** Visual treatment mapped to an existing Figma component set. It preserves the shared behaviour and geometry. */
    variant?: "fill" | "outline";
    /** Show the configured decorative mark before the label. */
    hasLeadingIcon?: boolean;
    /** Decorative icon snippet. An unassigned snippet renders no slot. */
    leadingIcon?: Snippet;
    /** Show the configured decorative mark after the label. */
    hasTrailingIcon?: boolean;
    /** Decorative icon snippet, not a separate remove control. */
    trailingIcon?: Snippet;
    /** Short label naming the action, supplied in its original case. */
    labelText?: string;
    /** Unique native button id. */
    id?: string;
    /** Submitter name included on form submission. */
    name?: string;
    /** Submitter value paired with name. */
    value?: string;
    /** Id of the associated form, including one outside the ancestors. */
    form?: string;
    /** Space-separated supporting element ids for aria-describedby. */
    descriptionIds?: string;
    /** Native click callback for pointer, Enter and Space activation. Disabled controls do not activate; preventDefault cancels native form behaviour. */
    onclick?: (event: MouseEvent) => void;
};

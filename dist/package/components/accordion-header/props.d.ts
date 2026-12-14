import type { Snippet } from "svelte";
export type AccordionHeaderProps = {
    /** The five current Figma density presets; the consumer owns available width. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Native availability; hover, active and focus are browser states. */
    state?: "default" | "disabled";
    /** Bindable disclosure state; reflected in aria-expanded. */
    isExpanded?: boolean;
    /** Position of the expand/collapse icon. */
    expandIconPosition?: "leading" | "trailing";
    /** The paired expand/collapse marks, independent of their leading or trailing position. */
    expandIcon?: "chevron" | "plus" | "dropdown";
    /** Visible accessible disclosure name. */
    labelText?: string;
    /** Show the configured decorative icon. */
    hasIcon?: boolean;
    /** Configured decorative mark beside the title. */
    icon?: Snippet;
    /** Disclosure button ID. */
    id?: string;
    /** ID of the controlled body region. */
    controls?: string;
    /** Native activation, after the bound expansion state changes. */
    onclick?: (event: MouseEvent) => void;
};

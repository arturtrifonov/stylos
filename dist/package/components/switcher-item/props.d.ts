import type { Snippet } from "svelte";
export type SwitcherItemProps = {
    /** The five current Figma density presets; the consumer owns available width. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Inherited from Switcher when nested. Base selects with a bold base surface; primary also colours unselected labels. */
    tone?: "base" | "primary";
    /** Native item availability. The browser derives hover, pressing and focus; a disabled Switcher disables every item. */
    state?: "default" | "disabled";
    /** Unique value within the group. */
    value?: string;
    /** Visible and accessible name. */
    labelText?: string;
    /** Show the configured count in a Badge after the label, following the segment size and selection (added 2026-12-03, issue #108). */
    hasBadge?: boolean;
    /** Badge count. It is read as part of the segment's name, so the label should say what is counted. */
    numberText?: string;
    /** Show the configured leading mark. */
    hasLeadingIcon?: boolean;
    /** Decorative Icon snippet rendered directly before the label text, without a wrapper. */
    leadingIcon?: Snippet;
    /** Show the configured trailing mark. */
    hasTrailingIcon?: boolean;
    /** Decorative Icon snippet rendered directly after the label text and badge, without a wrapper. */
    trailingIcon?: Snippet;
};

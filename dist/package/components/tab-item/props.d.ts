import type { Snippet } from "svelte";
export type TabItemProps = {
    /** The five current Figma density presets; the consumer owns available width. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Native button availability. */
    state?: "default" | "disabled";
    /** Unique selection value. */
    value?: string;
    /** Visible tab name. */
    labelText?: string;
    /** Tab button ID used by the panel aria-labelledby. */
    id?: string;
    /** Associated panel ID. */
    controls?: string;
    /** Show the configured count in a Badge that follows the tab size and selection. */
    hasBadge?: boolean;
    /** Badge count; include its meaning in the surrounding context. */
    numberText?: string;
    /** Show the configured leading mark. */
    hasLeadingIcon?: boolean;
    /** Decorative Icon snippet rendered directly before the label text, without a wrapper. Also shown beside the label in the overflow menu. */
    leadingIcon?: Snippet;
    /** Show the configured trailing mark. */
    hasTrailingIcon?: boolean;
    /** Decorative Icon snippet rendered directly after the label and badge, without a wrapper. */
    trailingIcon?: Snippet;
};

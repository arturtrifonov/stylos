import type { Snippet } from "svelte";
export type SwitcherItemIconProps = {
    /** The square segment and its centred icon. Inherited from Switcher when nested. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Inherited from Switcher when nested. Base selects with a bold base surface; primary also colours unselected icons. */
    tone?: "base" | "primary";
    /** Native item availability. The browser derives hover, pressing and focus; a disabled Switcher disables every item. */
    state?: "default" | "disabled";
    /** Unique value within the group. */
    value?: string;
    /** Required name of the choice for the radio's aria-label, such as Calendar view. It names the choice rather than the glyph, and the segment shows it as a tooltip on hover and keyboard focus. */
    accessibleName?: string;
    /** Decorative Icon snippet rendered directly in the segment, without a wrapper. No icon is supplied by the component. */
    icon?: Snippet;
};

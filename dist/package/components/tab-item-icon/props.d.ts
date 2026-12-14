import type { Snippet } from "svelte";
export type TabItemIconProps = {
    /** The square tab and its centred icon. Inherited from Tabs Horizontal when nested. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Native availability. The browser derives hover and pressing; disabled tabs are skipped by arrow navigation. */
    state?: "default" | "disabled";
    /** Unique non-empty value within the tab list. */
    value?: string;
    /** Required name of the tab for aria-label, such as Calendar. It names the view rather than the glyph, labels the tab in the overflow menu, and is shown as a tooltip on hover and keyboard focus. */
    accessibleName?: string;
    /** Native id referenced by the panel's aria-labelledby. */
    id?: string;
    /** ID of the associated tab panel for aria-controls. */
    controls?: string;
    /** Show the configured count in a Badge after the icon; the tab widens to hold it. */
    hasBadge?: boolean;
    /** Badge count; include its meaning in the accessible name or the surrounding context. */
    numberText?: string;
    /** Decorative Icon snippet rendered directly in the tab, without a wrapper. No icon is supplied by the component. */
    icon?: Snippet;
};

import type { Snippet } from "svelte";
export type TabsHorizontalProps = {
    /** The five Figma density presets for the row, its tabs, the overflow trigger and its menu. Width belongs to the consumer. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Bindable selected child value. Empty selects the first available child after mount. */
    value?: string;
    /** Accessible name of the tablist. */
    accessibleName?: string;
    /** Accessible name of the overflow trigger and its menu, shown only while tabs do not fit. */
    moreAccessibleName?: string;
    /** Selection activation event after the bound value changes. */
    onchange?: (event: Event) => void;
    /** Tab Item and Tab Item Icon children in display order, with unique non-empty values. */
    tabsSlot?: Snippet;
    /** Consumer panels with matching IDs, role tabpanel, aria-labelledby and visibility controlled by the bound value. */
    panelsSlot?: Snippet;
};

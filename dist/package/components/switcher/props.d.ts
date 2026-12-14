import type { Snippet } from "svelte";
export type SwitcherProps = {
    /** The five current Figma density presets; the consumer owns available width. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Colour of the selected segment and the group border; primary also colours unselected labels. */
    tone?: "base" | "primary";
    /** Bindable selected child value. Empty selects the first available child after mount. */
    value?: string;
    /** Accessible name of the group. */
    accessibleName?: string;
    /** Configured Switcher Item and Switcher Item Icon segments, laid out directly by the group. The group does not invent product choices. */
    children?: Snippet;
    /** Selection activation event after the bound value changes. */
    onchange?: (event: Event) => void;
    /** Native radio group/form key; a unique group name is generated when omitted. */
    name?: string;
    /** Optional external form ID. */
    form?: string;
    /** Disable every segment as a native fieldset. */
    state?: "default" | "disabled";
};

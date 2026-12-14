import type { Snippet } from "svelte";
export type AccordionProps = {
    /** The five current Figma density presets; the consumer owns available width. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Availability of the disclosure button. */
    state?: "default" | "disabled";
    /** Bindable state. A collapsed body remains mounted and hidden from interaction. */
    isExpanded?: boolean;
    /** Position of the expand/collapse icon; Accordion Figma composition uses trailing. */
    expandIconPosition?: "leading" | "trailing";
    /** The paired expand/collapse marks. The mark changes with the expanded state independently of its leading or trailing position. */
    expandIcon?: "chevron" | "plus" | "dropdown";
    /** The section title's heading level, chosen to fit the surrounding page hierarchy. This is a semantic choice and does not change the title's visual size. */
    headingLevel?: "1" | "2" | "3" | "4" | "5" | "6";
    /** Forwarded to Accordion Header. */
    labelText?: string;
    /** Show a configured decorative title icon. */
    hasIcon?: boolean;
    /** Configured decorative title icon. */
    icon?: Snippet;
    /** Section content; may contain existing Stylos components. */
    children?: Snippet;
    /** Base ID for unique header and body associations. */
    id?: string;
    /** Native activation event after expansion changes. */
    onchange?: (event: Event) => void;
};

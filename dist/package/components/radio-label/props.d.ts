export type RadioLabelProps = {
    /** Drives the circle, the text measure and the gap together. They are not separately settable. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Availability of the native radio. Hover, pressing and keyboard focus are derived by the browser. Disabled inputs and disabled fieldsets prevent selection, focus and submission. */
    state?: "default" | "disabled";
    /** Selection, bindable through bind:isChecked. Native activation selects this option and unchecks peers with the same nonempty name, form owner and tree. Bindings follow selection of managed and native peers. Form reset restores the initial group defaults. */
    isChecked?: "false" | "true";
    /** One line, sentence case, no terminal period — it is an option, not a sentence. Wrapping is neither supported nor prevented: long text silently widens the component past its container. Options in one group should be phrased in parallel, because a person reads them as a set and compares them by their differences. */
    labelText?: string;
    /** Native input id. Generated per instance when omitted; consumer-supplied ids must be unique. */
    id?: string;
    /** Shared nonempty name defines the mutually exclusive options within one form owner and tree. Empty names do not group or submit. Use fieldset and legend to name the group. */
    name?: string;
    /** Value submitted when checked and enabled. Supply a distinct value for each option in a named group. */
    value?: string;
    /** Optional form id for an input outside its form. Otherwise the enclosing form owns the input. */
    form?: string;
    /** Accessible name mapped to aria-label. Leave empty for the visible label to supply the name. */
    accessibleName?: string;
    /** Space-separated ids of explanatory or error copy, mapped to aria-describedby. */
    descriptionIds?: string;
    /** Native validity requires a selection in this group. No inline error appearance is supplied. */
    isRequired?: boolean;
};

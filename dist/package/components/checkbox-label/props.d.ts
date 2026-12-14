export type CheckboxLabelProps = {
    /** Drives the box, the text measure and the gap together. They are not separately settable. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Availability of the native input; hover, pressing and focus are derived by the browser across the whole label. The visual change happens in the box; the label follows only on disabled, and selection does not change the label at all. */
    state?: "default" | "disabled";
    /** Bindable selection through bind:isChecked; click or Space toggles false/true and activating mixed selects true. Reset restores the initial value. Does not affect the label. */
    isChecked?: "false" | "true" | "mixed";
    /** One line, sentence case, no terminal period — it is an option, not a sentence. Wrapping is prevented: long text widens the component past its container. Use Checkbox Text when width is constrained. */
    labelText?: string;
    /** Optional native input id. The component generates a stable instance id when omitted; consumers keep supplied ids unique. */
    id?: string;
    /** Form field name. An empty name leaves the control out of submitted form data. */
    name?: string;
    /** Form value submitted when checked and enabled. false and mixed submit no value. */
    value?: string;
    /** An optional form id for a control outside its form. Otherwise the enclosing form owns the input. */
    form?: string;
    /** Optional accessible-name override mapped to aria-label. Leave empty for the visible label to supply the name; use a concise override for long copy. */
    accessibleName?: string;
    /** Space-separated ids of persistent explanatory content, mapped to aria-describedby. These descriptions supplement the accessible name. */
    descriptionIds?: string;
    /** Native form validity requires a checked value. Unchecked and mixed fail this requirement; no separate error appearance is supplied. */
    isRequired?: boolean;
};

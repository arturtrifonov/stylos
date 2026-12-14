import type { Snippet } from "svelte";
export type CheckboxTextProps = {
    /** Drives the box, the text measure and the gap together. It does not set the width. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Availability of the native input; hover, pressing and focus are derived by the browser across the whole label. The visual change happens in the box; the copy follows only on disabled, and selection does not change the copy at all. */
    state?: "default" | "disabled";
    /** Bindable selection through bind:isChecked; click or Space toggles false/true and activating mixed selects true. Reset restores the initial value. Does not affect the copy. */
    isChecked?: "false" | "true" | "mixed";
    /** Prose: sentence case, full sentences, terminal punctuation. Written to wrap — if it never wraps, Checkbox Label is the right component. Ticking must mean assent to exactly what is written, so explanation that is not part of the agreement belongs beneath the field rather than inside the label. */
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
    /** Optional phrasing content rendered as children instead of label text, for inline links or emphasis. Use text and anchors only; no nested labels or additional form controls. Clicking a link follows the link without toggling the checkbox. */
    children?: Snippet;
};

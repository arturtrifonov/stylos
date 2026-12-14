import type { Snippet } from "svelte";
export type RadioTextProps = {
    /** Drives the circle, the text measure and the gap together. It does not set the width. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Availability of the native radio. Hover, pressing and keyboard focus are derived by the browser. Disabled inputs and disabled fieldsets prevent selection, focus and submission. */
    state?: "default" | "disabled";
    /** Selection, bindable through bind:isChecked. Native activation selects this option and unchecks peers with the same nonempty name, form owner and tree. Bindings follow selection of managed and native peers. Form reset restores the initial group defaults. */
    isChecked?: "false" | "true";
    /** Prose: sentence case, full sentences, terminal punctuation. Written to wrap — if it never wraps, Radio Label is the right component. The options in one group have to be comparable, so they want the same shape and roughly the same length; a group where one option is a paragraph and the rest are three words reads as a recommendation rather than a choice. */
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
    /** Optional phrasing content rendered as children instead of label text. Use text, emphasis and anchors; no nested labels or additional form controls. Clicking an anchor follows the link without selecting the radio. */
    children?: Snippet;
};

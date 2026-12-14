import type { Snippet } from "svelte";
export type ToggleTextProps = {
    /** Drives the track, the text measure and the gap together. It does not set the width. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Availability of the native switch. Hover, pressing and keyboard focus come from the browser. Disabled inputs and disabled fieldsets prevent switching, focus and submission. */
    state?: "default" | "disabled";
    /** Binary on/off setting, bindable through bind:isChecked. Native activation updates it immediately; form reset restores the initial value and respects cancellation. Mixed is not part of the web API. */
    isChecked?: "false" | "true";
    /** Prose: sentence case, full sentences, terminal punctuation. Written to wrap — if it never wraps, Toggle Label is the right component. Because the switch acts at once, the copy is the last thing a person reads before the change happens, so it says what will happen rather than what the setting is called. */
    labelText?: string;
    /** Native input id. Generated per instance when omitted; consumer-supplied ids must be unique. */
    id?: string;
    /** Native form field name. Only enabled, checked switches with a nonempty name submit. */
    name?: string;
    /** Value submitted when checked and enabled. */
    value?: string;
    /** Optional form id for an input outside its form. Otherwise the enclosing form owns the input. */
    form?: string;
    /** Accessible name mapped to aria-label. Leave empty for the visible label to supply the name. */
    accessibleName?: string;
    /** Space-separated ids of explanatory or error copy, mapped to aria-describedby. */
    descriptionIds?: string;
    /** Native validity requires this switch to be on. No inline error appearance is supplied. */
    isRequired?: boolean;
    /** Optional phrasing content rendered as children instead of label text. Use text, emphasis and anchors; no nested labels or additional form controls. Clicking an anchor follows the link without switching the control. */
    children?: Snippet;
};

export type ToggleInputProps = {
    /** The track, and with it the thumb. Nothing else about the component changes with it. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Availability of the native switch. Hover, pressing and keyboard focus come from the browser. Disabled inputs and disabled fieldsets prevent switching, focus and submission. */
    state?: "default" | "disabled";
    /** Binary on/off setting, bindable through bind:isChecked. Native activation updates it immediately; form reset restores the initial value and respects cancellation. Mixed is not part of the web API. */
    isChecked?: "false" | "true";
    /** Native input id. Supply one for external label association. */
    id?: string;
    /** Native form field name. Only enabled, checked switches with a nonempty name submit. */
    name?: string;
    /** Value submitted when checked and enabled. */
    value?: string;
    /** Optional form id for an input outside its form. Otherwise the enclosing form owns the input. */
    form?: string;
    /** Accessible name mapped to aria-label. Supply this or associate an external label. */
    accessibleName?: string;
    /** Space-separated ids of visible text that names the input, mapped to aria-labelledby. Use it instead of accessible name when the name is already on screen; it takes precedence over accessible name. */
    labelIds?: string;
    /** Space-separated ids of explanatory or error copy, mapped to aria-describedby. */
    descriptionIds?: string;
    /** Native validity requires this switch to be on. No inline error appearance is supplied. */
    isRequired?: boolean;
};

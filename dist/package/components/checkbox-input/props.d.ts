export type CheckboxInputProps = {
    /** The box dimension. Nothing else about the component changes with it. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Availability of the native control. Pointer hover, pressing and keyboard focus are derived by the browser. disabled prevents changes, keyboard focus and form submission. A disabled fieldset has the same effect. */
    state?: "default" | "disabled";
    /** Selection, bindable in Svelte through bind:isChecked. Click or Space toggles false/true; activating mixed selects true. Form reset restores the selection supplied at mount, including mixed. The unchecked box is a surface and a border; the checked and mixed box is a filled surface with no border and a mark. */
    isChecked?: "false" | "true" | "mixed";
    /** The native input id, used by a surrounding label or other association. The consumer keeps ids unique. */
    id?: string;
    /** Form field name. An empty name leaves the control out of submitted form data. */
    name?: string;
    /** Form value submitted when checked and enabled. false and mixed submit no value. */
    value?: string;
    /** An optional form id for a control outside its form. Otherwise the enclosing form owns the input. */
    form?: string;
    /** The input's accessible name, mapped to aria-label. Leave empty when an associated HTML label already supplies the name. The component draws no visible label. */
    accessibleName?: string;
    /** Space-separated ids of visible text that names the input, mapped to aria-labelledby. Use it instead of accessible name when the name is already on screen; it takes precedence over accessible name. */
    labelIds?: string;
    /** Space-separated ids of persistent explanatory content, mapped to aria-describedby. These descriptions supplement the accessible name. */
    descriptionIds?: string;
    /** Native form validity requires a checked value. Unchecked and mixed fail this requirement; no separate error appearance is supplied. */
    isRequired?: boolean;
};

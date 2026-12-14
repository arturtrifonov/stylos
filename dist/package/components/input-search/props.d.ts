import type { Snippet } from "svelte";
export type InputSearchProps = {
    /** Field height, padding, text and icon sizes. Width belongs to the consumer. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Editing mode. Hover and focus follow the native input; they are not simulated props. */
    state?: "default" | "read only" | "disabled";
    /** Native text value, bindable in Svelte. The Figma input text property maps here; is filled follows whether this value is empty. */
    value?: string;
    /** Shows the associated Label above the field. When hidden, supply an external label or accessible name. */
    hasLabel?: boolean;
    /** Passed to the nested Label and used as the visible field's accessible name. */
    labelText?: string;
    /** Shows the Label's optional supporting hint. Search has no validation state. */
    hasAdditionalText?: boolean;
    /** Supporting hint, associated with the field through aria-describedby. */
    additionalText?: string;
    /** Enables the native placeholder. A hint in the supporting line remains visible while typing. */
    hasPlaceholder?: boolean;
    /** Example format for the empty field; does not provide its accessible name. */
    placeholderText?: string;
    /** Shows the supplied leading decorative mark. No placeholder drawing is substituted. */
    hasLeadingIcon?: boolean;
    /** Decorative snippet before the value, normally Icon. */
    leadingIcon?: Snippet;
    /** Accessible name of the clear button, for localization. Defaults to Clear followed by the field label or accessible name. The button appears only for a nonempty editable value; it clears value, emits input then change, and returns focus to the input without submitting the form. */
    clearAccessibleName?: string;
    /** Shows a unit or qualifier after the value; it is not part of the submitted value. */
    hasSuffixText?: boolean;
    /** Unit or qualifier, included in the field's accessible description. */
    suffixText?: string;
    /** Native required constraint and the nested Label's required marker. */
    isRequired?: boolean;
    /** Native control ID. A stable instance ID is generated when omitted. */
    id?: string;
    /** Native form-data key. */
    name?: string;
    /** ID of an external form, when the field is outside it. */
    form?: string;
    /** Native autocomplete hint. */
    autocomplete?: string;
    /** Nonvisual accessible name when has label is false. */
    accessibleName?: string;
    /** Space-separated external label IDs for aria-labelledby when has label is false. */
    labelIds?: string;
    /** Additional description IDs, combined with the component's supporting text and suffix. */
    descriptionIds?: string;
    /** Native input event; value binding is already updated when the callback runs. Clearing emits one bubbling input event with an empty value. */
    oninput?: (event: Event) => void;
    /** Native change event when the edited value is committed. Clearing commits the empty value with one bubbling change event after input. */
    onchange?: (event: Event) => void;
};

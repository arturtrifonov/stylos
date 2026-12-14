import type { Snippet } from "svelte";
export type InputTextProps = {
    /** Native text-like input type: text, password, email, tel or url. Password masks the displayed characters; every supported type uses the same input, string binding, field structure and form semantics. Native browser value handling and validity follow the selected type. Email and URL use native browser validity; validation remains the consumer-supplied visual outcome. */
    type?: "text" | "password" | "email" | "tel" | "url";
    /** Field height, padding, text and icon sizes. Width belongs to the consumer. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Editing mode. Hover and focus follow the native input; they are not simulated props. */
    state?: "default" | "read only" | "disabled";
    /** Consumer-supplied checking result. Error and warning show supporting text; success shows only a mark. Read-only and disabled suppress the outcome. Only error sets aria-invalid; a warning is advisory. */
    validation?: "off" | "error" | "warning" | "success";
    /** Native text value, bindable in Svelte. The Figma input text property maps here; is filled follows whether this value is empty. */
    value?: string;
    /** Shows the associated Label above the field. When hidden, supply an external label or accessible name. */
    hasLabel?: boolean;
    /** Passed to the nested Label and used as the visible field's accessible name. */
    labelText?: string;
    /** Shows the Label's supporting line outside error and warning, which require the line. */
    hasAdditionalText?: boolean;
    /** Hint or validation message, associated with the field through aria-describedby. */
    additionalText?: string;
    /** Enables the native placeholder. A hint in the supporting line remains visible while typing. */
    hasPlaceholder?: boolean;
    /** Example format for the empty field; does not provide its accessible name. */
    placeholderText?: string;
    /** Shows the supplied leading decorative mark. No placeholder drawing is substituted. */
    hasLeadingIcon?: boolean;
    /** Decorative snippet before the value, normally Icon. */
    leadingIcon?: Snippet;
    /** Shows the supplied trailing decorative mark. */
    hasTrailingIcon?: boolean;
    /** Decorative snippet after validation. Not an action slot. */
    trailingIcon?: Snippet;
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
    /** Native input event; value binding is already updated when the callback runs. */
    oninput?: (event: Event) => void;
    /** Native change event when the edited value is committed. */
    onchange?: (event: Event) => void;
};

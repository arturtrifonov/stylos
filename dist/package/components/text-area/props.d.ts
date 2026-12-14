import type { Snippet } from "svelte";
export type TextAreaProps = {
    /** Field height, padding, text and icon sizes. Width belongs to the consumer. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Editing mode. Hover and focus follow the native input; they are not simulated props. */
    state?: "default" | "read only" | "disabled";
    /** Consumer-supplied checking result, overlaid without reserving text width. Error and warning show supporting text; success shows only a mark. Read-only and disabled suppress the outcome. Only error sets aria-invalid; a warning is advisory. */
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
    /** Decorative snippet at the upper trailing edge. Not an action slot. */
    trailingIcon?: Snippet;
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
    /** Additional description IDs, combined with the component's supporting text and counter. */
    descriptionIds?: string;
    /** Native input event; value binding is already updated when the callback runs. */
    oninput?: (event: Event) => void;
    /** Native change event when the edited value is committed. */
    onchange?: (event: Event) => void;
    /** Show the count beneath the textarea. By default it derives from the native value and optional maxlength; counter text can override its display. */
    hasCounterText?: boolean;
    /** Optional custom counter display. When omitted, show the UTF-16 length of the value, with / maxlength only when a valid limit exists. CR and CRLF count as native LF. This display never enforces a limit. */
    counterText?: string;
    /** Optional words for the counter in the textarea's description, which replace the visible count for assistive technology. When omitted, a custom counter text is spoken as it is, otherwise "13 of 40 characters", or "13 characters" without a valid limit. Supply it to translate the words. */
    counterAccessibleText?: string;
    /** Optional native maximum number of UTF-16 code units. Accepts nonnegative integers, including zero; missing, negative or fractional values impose no limit. Existing over-limit values are not silently truncated. */
    maxlength?: number;
    /** Optional native minimum UTF-16 length for validation. Accepts nonnegative integers; missing, negative or fractional values are ignored. When both limits exist, supply minlength less than or equal to maxlength. */
    minlength?: number;
};

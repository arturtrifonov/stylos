import type { Snippet } from "svelte";
export type SelectProps = {
    /** Field height, padding, text and icon sizes. Width belongs to the consumer. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Interaction mode. Hover and focus are native. Read-only stays focusable but cannot open or clear; disabled also leaves form submission. */
    state?: "default" | "read only" | "disabled";
    /** Consumer-supplied checking result. Error and warning show supporting text; success shows only a mark. Read-only and disabled suppress the outcome. Only error sets aria-invalid; a warning is advisory. */
    validation?: "off" | "error" | "warning" | "success";
    /** Selected option value, bindable in Svelte. Empty string means no selection; is filled is derived. Options need unique non-empty values. */
    value?: string;
    /** Shows the associated Label above the field. When hidden, supply an external label or accessible name. */
    hasLabel?: boolean;
    /** Passed to the nested Label and used as the visible field's accessible name. */
    labelText?: string;
    /** Shows the Label's supporting line outside error and warning, which require the line. */
    hasAdditionalText?: boolean;
    /** Hint or validation message, associated with the field through aria-describedby. */
    additionalText?: string;
    /** Shows the placeholder before an option is chosen. */
    hasPlaceholder?: boolean;
    /** Instruction for the empty field; does not provide its accessible name. */
    placeholderText?: string;
    /** Shows the supplied leading decorative mark. No placeholder drawing is substituted. */
    hasLeadingIcon?: boolean;
    /** Decorative snippet before the value, normally Icon. */
    leadingIcon?: Snippet;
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
    /** Input event from the native form bridge. */
    oninput?: (event: Event) => void;
    /** Change event from the native form bridge; the value binding has been updated. */
    onchange?: (event: Event) => void;
    /** Optional selected label for server rendering before the adapter resolves it from the option rows. It does not set the value. */
    inputText?: string;
    /** Shows a separate clear action only when a value is chosen and the field is editable. */
    hasClearButton?: boolean;
    /** Localized field-specific clear action name. Defaults to Clear plus the visible field label. */
    clearAccessibleName?: string;
    /** CSS length limiting the Dropdown option area; empty uses its size-token default. */
    maxHeight?: string;
    /** Dropdown Item Default snippets. Select supplies the Dropdown panel and size context; each option has a unique non-empty value. */
    children?: Snippet;
};

import type { Snippet } from "svelte";
export type ButtonProps = {
    /** Semantic colour role, shared by all three visual treatments. */
    tone?: "base" | "primary" | "warning" | "danger" | "success";
    /** The band height, and with it the label measure, the padding, the gap and the icon slots. Sized to the density of the surface the button sits on rather than to the importance of the action — importance is what tone is for. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Availability of the native control. The browser derives hover, pressing and keyboard focus; disabled prevents activation and focus. A disabled fieldset has the same effect. */
    state?: "default" | "disabled";
    /** Native form behaviour. button performs only the supplied action; submit submits its associated form; reset restores that form's default values. */
    type?: "button" | "submit" | "reset";
    /** Visual treatment mapped to an existing Figma component set. It preserves the shared behaviour and geometry. */
    variant?: "base" | "outline" | "ghost";
    /** Shows a mark before the label. Off by default: the label names the action, and a mark in front is for the cases where the action has a symbol the reader already knows. */
    hasLeadingIcon?: boolean;
    /** The mark shown before the label. It qualifies the action rather than naming it, so a button whose meaning rests on the mark alone is a button with the wrong label. */
    leadingIcon?: Snippet;
    /** Shows a mark after the label. This is the side for a mark that points outward — that the action opens something, continues somewhere, or reveals more. */
    hasTrailingIcon?: boolean;
    /** The mark shown after the label, on the same terms as the leading one. */
    trailingIcon?: Snippet;
    /** Short label naming the action, supplied in its original case. */
    labelText?: string;
    /** Native button id; the consumer keeps it unique. */
    id?: string;
    /** The submitter name included when this button submits its form. */
    name?: string;
    /** The submitter value paired with name. */
    value?: string;
    /** Id of an associated form, including a form outside the button's ancestors. */
    form?: string;
    /** Space-separated supporting element ids for aria-describedby. */
    descriptionIds?: string;
    /** Native click callback for pointer and keyboard activation. It receives a MouseEvent; preventDefault cancels the native submit/reset action. Disabled controls do not activate. */
    onclick?: (event: MouseEvent) => void;
};

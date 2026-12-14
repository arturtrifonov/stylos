import type { Snippet } from "svelte";
export type ButtonIconProps = {
    /** Visual treatment mapped to an existing Figma component set. It preserves the shared behaviour and geometry. */
    variant?: "base" | "outline" | "ghost";
    /** Semantic colour role, shared by all three treatments. The icon inherits the corresponding Button foreground. */
    tone?: "base" | "primary" | "warning" | "danger" | "success";
    /** The fixed square target and its centred icon, using the recorded Object and Element size runs. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Availability of the native control. The browser derives hover, pressing and keyboard focus; disabled prevents activation and focus. A disabled fieldset has the same effect. */
    state?: "default" | "disabled";
    /** Native form behaviour. button performs only the supplied action; submit submits its associated form; reset restores that form's default values. */
    type?: "button" | "submit" | "reset";
    /** Configured decorative Icon snippet. No icon is supplied by the component; the sample selects add. */
    icon?: Snippet;
    /** Required consumer-supplied action name for aria-label, such as Add item or Open filters. It describes the action rather than the glyph, and the button shows it as a tooltip on hover and keyboard focus. */
    accessibleName?: string;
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

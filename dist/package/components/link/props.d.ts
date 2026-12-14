import type { Snippet } from "svelte";
export type LinkProps = {
    /** How much of the reader's attention the link is entitled to. It changes the label colour and nothing else; the underline, the weight and the interaction surface are the same either way. */
    tone?: "primary" | "base";
    /** The box, and with it the label measure, the gap and the icon slots. The Element run and the Element type profile, with no component-specific mapping — a link is sized to match the text it sits beside, so the value is usually chosen by the surrounding content rather than by the link. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Availability of the destination. Pointer hover, pressing and keyboard focus are derived by the browser. Disabled changes the label colour, removes the destination and leaves the link out of the tab order. */
    state?: "default" | "disabled";
    /** Extends the link's pointer target to its containing card without changing its layout size or accessible name. Use one expanded link per card; separate interactive elements remain independently operable above this area. Hovering or pressing the expanded area gives the link its usual feedback. Disabled removes the expanded target as well as the destination. */
    hasExpandedHitArea?: boolean;
    /** Shows an icon before the label. Off by default: a link is its words, and a mark in front of them is for the cases where the destination has a recognisable symbol — an external target, a file type, a service. */
    hasLeadingIcon?: boolean;
    /** The mark shown before the label. It is decoration for the label rather than a name of its own, so it must not be the only thing saying where the link goes. */
    leadingIcon?: Snippet;
    /** Shows an icon after the label. This is the usual side for a mark that qualifies the destination rather than identifying it — that the link leaves the application, opens in a new place, or expands. */
    hasTrailingIcon?: boolean;
    /** The mark shown after the label, on the same terms as the leading one. */
    trailingIcon?: Snippet;
    /** The words of the link, and its accessible name. They have to name the destination on their own, because nothing else in the component does. */
    labelText?: string;
    /** The destination written to the native anchor. Disabled removes href rather than intercepting navigation after activation. */
    href?: string;
};

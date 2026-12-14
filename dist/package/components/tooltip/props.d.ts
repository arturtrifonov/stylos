import type { Snippet } from "svelte";
export type TooltipProps = {
    /** One root HTML element that the tooltip describes, usually a button or link. The web component attaches behaviour to that element without adding another focus stop. In Svelte this sole slot is supplied as children. The trigger needs its own accessible name and must be keyboard reachable; no trigger means no tooltip is rendered. */
    children?: Snippet;
    /** Whether the text is one line or a paragraph, and it changes three things at once because they are one decision. string hugs its width, takes the line height for single-line content, and centres. text takes a width from wherever it is used, wraps inside it, takes the same measure in the line height family for wrapping content — which is looser, because a paragraph needs the leading a label does not — and aligns left, since centred prose is read a line at a time rather than read. */
    type?: "string" | "text";
    /** Which of the two treatments the slab takes. Both are neutral — a tooltip describes, and description has no severity — so the choice is about the surface underneath rather than about what the words mean. There is no danger tooltip and no success one; a tooltip that needs a colour is carrying a message, and a message is a different component. */
    tone?: "base" | "inverted";
    /** The measure of the text, and with it the padding around it. Chosen to sit under the density of the surface the tooltip belongs to rather than to the importance of what it says — a tooltip is never the important thing on screen. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** What the control does or means, in the fewest words that say it. It is not transformed — the case is whatever is written, unlike the label of a button or a tag — because a tooltip is read as a sentence rather than scanned as a marker. Neither form truncates: the single-line one widens until the words fit and the wrapping one grows downward, so length shows up as a slab that has outgrown the thing it describes. */
    tooltipText?: string;
    /** The preferred side of the trigger, bottom by default, separated by gap/g-0_500. The overlay may flip or shift when the preferred position would leave the viewport. Placement does not add an arrow. */
    placement?: "top" | "bottom" | "left" | "right";
    /** A CSS width for the wrapping text form, supplied by its consumer. auto imposes no chosen width; a named width is limited by the available viewport width. The single-line form ignores this property. */
    contentWidth?: string;
};

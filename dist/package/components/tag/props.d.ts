import type { Snippet } from "svelte";
export type TagProps = {
    /** Semantic colour role. fill uses inverted text on a bold band; outline uses the corresponding text and border roles on a subtle band. */
    tone?: "base" | "primary" | "warning" | "danger" | "success";
    /** The band height, and with it the label measure, the padding, the gap and the icon slots. A tag is sized to sit beside the content it labels rather than to be read on its own, which is why the run starts smaller than anything else at this level. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Whether the label is set in capitals. uppercase transforms it and widens the letter spacing to match; original leaves it exactly as written. The value names what happens to the text, not what the text becomes — original is not lower case, it is no change. */
    textCase?: "uppercase" | "original";
    /** Visual treatment mapped to an existing Figma component set. It preserves the shared behaviour and geometry. */
    variant?: "fill" | "outline";
    /** Shows a mark before the label. Off by default: a tag is its word, and a mark in front is for the cases where the category has a symbol a reader already knows. */
    hasLeadingIcon?: boolean;
    /** The mark shown before the label. It qualifies the word rather than replacing it, so a tag whose meaning rests on the mark alone is a tag with the wrong label. */
    leadingIcon?: Snippet;
    /** Shows a mark after the label. This is the side for a mark that points outward — that the tag links somewhere, or that more follows. */
    hasTrailingIcon?: boolean;
    /** The mark shown after the label, on the same terms as the leading one. It is not a remove control: nothing here is interactive. */
    trailingIcon?: Snippet;
    /** Short classification label supplied in its original case. */
    labelText?: string;
};

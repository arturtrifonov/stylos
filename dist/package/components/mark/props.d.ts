import type { Snippet } from "svelte";
export type MarkProps = {
    /** Inherit paints the whole shape in the colour of the text around it, as an Icon is painted, whatever fills the drawing carries. Own keeps the drawing's own fills and strokes, for a shape whose colours are part of what it is. */
    color?: "inherit" | "own";
    /** The SVG viewBox of the drawing. The drawing is scaled to fit the icon footprint and centred; a shape that is not square keeps its proportions. */
    viewBox?: string;
    /** The drawing: SVG elements such as path, circle or g, written as the inside of an svg element. The component supplies the svg element, its size and its hiding from assistive technology. */
    children?: Snippet;
};

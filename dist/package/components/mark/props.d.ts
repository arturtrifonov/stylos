import type { Snippet } from "svelte";
export type MarkProps = {
    /** Off: the drawing keeps its own colours. On: the whole shape is painted in currentColor, the colour of the text around it, as an Icon is, whatever colours the drawing carries. Transparent parts stay transparent. */
    currentColor?: boolean;
    /** The SVG viewBox of the drawing. The drawing is scaled to fit the icon footprint and centred; a shape that is not square keeps its proportions. */
    viewBox?: string;
    /** The drawing: SVG elements such as path, circle or g, written as the inside of an svg element. The component supplies the svg element, its size and its hiding from assistive technology. */
    children?: Snippet;
};

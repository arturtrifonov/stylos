export type DividerProps = {
    /** Horizontal stands between stacked items and fills its container's width; vertical stands between items in a row and fills the row's height. */
    orientation?: "horizontal" | "vertical";
    /** The HTML element that carries the line. It does not change how the line looks. Span is decoration and says nothing to assistive technology; hr is a native separator and is read as one. */
    element?: "span" | "hr";
};

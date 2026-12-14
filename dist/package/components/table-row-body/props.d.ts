import type { Snippet } from "svelte";
export type TableRowBodyProps = {
    /** Row density, and it has to be the size every cell in the row, every other body row, and the header row are set to. It drives the row's inline padding; the height comes from the cells. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** The record's cells, in column order and matching the header row. A slot rather than an instance property because a row holds as many cells as the table has columns and they are rarely all the same component — a name, a date, a set of tags and a row of actions sit side by side. */
    children?: Snippet;
    /** Whether the row paints a surface. It is what banding is made of — every other row turns it on — and it is also the surface that hover darkens, so a row that shows hover has it on. A row with it off is transparent and shows the table through. */
    hasBackground?: boolean;
    /** Whether a rule sits along the bottom edge of the row, separating it from the next. An alternative to banding rather than a companion to it: a table usually wants one or the other. */
    hasDivider?: boolean;
};

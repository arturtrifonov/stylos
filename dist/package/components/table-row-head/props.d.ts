import type { Snippet } from "svelte";
export type TableRowHeadProps = {
    /** Row density, and it has to be the size every cell in the row and every body row in the table is set to. It drives the row's own padding; the cells carry their own run. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** The heading cells, in column order. A slot rather than an instance property because a row holds as many cells as the table has columns and they are not all the same component — a select-all checkbox and a named column sit side by side. */
    children?: Snippet;
};

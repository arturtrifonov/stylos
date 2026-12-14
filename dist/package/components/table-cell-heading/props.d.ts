import type { Snippet } from "svelte";
export type TableCellHeadingProps = {
    /** Row density, and it has to be the size the value cells in the same table are set to. Drives padding, gap, type, icon and the controls together. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Which edge the column name sits against, and it must match the alignment of the values beneath it. The whole cell mirrors: the controls move to the opposite edge from the name, so on a right-aligned numeric column they sit on the left and stay clear of the digits. */
    alignment?: "start" | "end";
    /** Whether a mark sits beside the column name — a unit, a source, the kind of thing the column holds. */
    hasIcon?: boolean;
    /** Which mark. Not called leading or trailing because alignment decides the side. */
    icon?: Snippet;
    /** The column name. One line, sentence case, no terminal period, and short — it truncates on the same terms as the values and a header that truncates leaves the column unnamed. The property is not called heading text: this is a cell, and its text is the cell's text, the same property the value cell exposes so the two stay swappable. */
    cellText?: string;
    /** Whether a second line sits under the column name, usually the unit the column is in. */
    hasAdditionalText?: boolean;
    /** The qualifier under the name — a unit, a currency, a period. It is set one weight heavier than the name above it, which is the one place this component departs from the value cell's treatment. */
    additionalText?: string;
    /** Whether the table is currently ordered by this column. It shows the sort control and marks the column. The direction is the cell's own: it knows which way the column is ordered and drives the control's arrow from it. */
    isSorted?: boolean;
    /** Whether this column is currently narrowing the rows. It shows the filter control and marks the column with the same rule is sorted uses. There is one mark, not one per state — it says the column is constrained and shows the reader how wide the column is — and which constraint is applied is told by the control that is showing. */
    isFiltered?: boolean;
    /** Optional native cell identifier. */
    id?: string;
    /** Applied sort direction, exposed through aria-sort only when is sorted is true. */
    sortDirection?: "ascending" | "descending";
    /** Localized sort action name; defaults to Sort by followed by the column name. */
    sortAccessibleName?: string;
    /** Localized filter action name; defaults to Filter by followed by the column name. */
    filterAccessibleName?: string;
    /** Native click on the sort action. The owner applies the result, usually by reversing sort direction. */
    onsortclick?: (event: MouseEvent) => void;
    /** Native click on the filter action. The owner applies the result. */
    onfilterclick?: (event: MouseEvent) => void;
};

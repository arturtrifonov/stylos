import type { Snippet } from "svelte";
export type TableCellTextProps = {
    /** Row density. Drives the padding, the gap, the type and the icon together, and through them the row height. It does not set the width. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Which edge of the column the value sits against. It mirrors the whole cell rather than just the text: the icon moves to the opposite edge from the text so it stays on the outside of the column. Amounts and counts are read against a common right edge, which is what end is for; everything else starts where the reader's eye does. */
    alignment?: "start" | "end";
    /** Whether a mark sits beside the value. The mark classifies the value — a currency, a file kind, a direction — and never acts. */
    hasIcon?: boolean;
    /** Which mark. Named for the meaning the set carries, not for a drawing. The property is not called leading or trailing because the side is not fixed — alignment decides it. */
    icon?: Snippet;
    /** The value. One line, no terminal period, and phrased so the first words identify it — the end of a long value is what gets cut. Values in one column have to be comparable, which usually means the same shape and the same unit rather than the same length. */
    cellText?: string;
    /** Whether a second, quieter line sits under the value. It qualifies the value rather than continuing it, and it doubles the row height, so a table that turns it on turns it on for the column. */
    hasAdditionalText?: boolean;
    /** The qualifier: a unit, an owner, a timestamp, the thing the value is of. It takes the secondary text role and a smaller measure, and it truncates on the same terms as the value above it. */
    additionalText?: string;
    /** Optional native cell identifier. */
    id?: string;
    /** Optional header IDs for a complex native table. Ordinary column associations use th scope=col. */
    headers?: string;
};

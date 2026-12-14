import type { Snippet } from "svelte";
export type DropdownItemParentProps = {
    /** Row density, and every option in one list is set to the same one. Drives the padding, the gap, the type and the arrow. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** How the row answers a pointer, and whether it can be chosen at all. */
    state?: "default" | "disabled";
    /** Whether a mark leads the row — what kind of thing the further list holds. */
    hasIcon?: boolean;
    /** Which mark leads. The arrow at the trailing end is not this property and cannot be swapped. */
    icon?: Snippet;
    /** The option. One line, truncated with an ellipsis — an option too long for the list is cut, so the words that tell it apart go first. */
    labelText?: string;
    /** Whether a second, quieter line sits under the option. It qualifies the option rather than continuing it, and it makes every row in the list taller. */
    hasAdditionalText?: boolean;
    /** The qualifier — what the option costs, what it does, why it is not available. Secondary text role at a smaller measure, truncated on the same terms. */
    additionalText?: string;
    /** Optional native button identifier. */
    id?: string;
    /** Identifier of the nested panel. The navigation owner opens it and restores focus to this row when returning. */
    controls?: string;
    /** Native activation callback for owners implementing another navigation composition. */
    onclick?: (event: MouseEvent) => void;
};

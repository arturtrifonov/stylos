import type { Snippet } from "svelte";
export type DropdownItemDefaultProps = {
    /** Option for the existing Select listbox; action for a native button in a navigation group or the Back band. The visual row is unchanged. */
    interaction?: "option" | "action";
    /** Native activation callback in action mode. */
    onclick?: (event: MouseEvent) => void;
    /** Row density, and every option in one list is set to the same one. Drives the padding, the gap, the type and the two marks. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Whether the option is available. Hover, pressed and keyboard highlighting are produced by real interaction. */
    state?: "default" | "disabled";
    /** Whether this is the option currently chosen. It tints the row, takes the label to the primary text role and puts a tick at the trailing end. */
    isSelected?: "false" | "true";
    /** Whether a mark leads the option — what kind of thing it is, where it comes from. */
    hasIcon?: boolean;
    /** Which mark leads. Named for the meaning the set carries, not for a drawing. The tick at the other end is not this property and cannot be swapped. */
    icon?: Snippet;
    /** The option. One line, truncated with an ellipsis — an option too long for the list is cut, so the words that tell it apart go first. */
    labelText?: string;
    /** Whether a second, quieter line sits under the option. It qualifies the option rather than continuing it, and it makes every row in the list taller. */
    hasAdditionalText?: boolean;
    /** The qualifier — what the option costs, what it does, why it is not available. Secondary text role at a smaller measure, truncated on the same terms. */
    additionalText?: string;
    /** Stable unique non-empty value identifying this option in its panel. */
    value?: string;
};

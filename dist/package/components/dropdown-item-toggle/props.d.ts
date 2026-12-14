export type DropdownItemToggleProps = {
    /** Row density, and every option in one list is set to the same one. Drives the padding, the gap, the type and the control, and the control is driven in step so it is never a size out from its row. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** How the row answers a pointer, and whether it can be chosen at all. */
    state?: "default" | "disabled";
    /** Bindable binary value. Whether this option is on. It throws the switch, tints the row and takes the label to the primary text role. */
    isSelected?: "false" | "true";
    /** Which end of the row the switch sits at. Leading where the switch is the point of the row; trailing where the option is named first and the switch answers it. */
    alignment?: "start" | "end";
    /** The option. One line, truncated with an ellipsis — an option too long for the list is cut, so the words that tell it apart go first. */
    labelText?: string;
    /** Whether a second, quieter line sits under the option. It qualifies the option rather than continuing it, and it makes every row in the list taller. */
    hasAdditionalText?: boolean;
    /** The qualifier — what the option costs, what it does, why it is not available. Secondary text role at a smaller measure, truncated on the same terms. */
    additionalText?: string;
    /** Optional native control identifier; an instance ID is generated otherwise. */
    id?: string;
    /** Native form field name. */
    name?: string;
    /** Native form value submitted when selected. */
    value?: string;
    /** Associated form ID, including when the popup is portalled. */
    form?: string;
    /** Native change event after the control changes; isSelected also supports binding. */
    onchange?: (event: Event) => void;
};

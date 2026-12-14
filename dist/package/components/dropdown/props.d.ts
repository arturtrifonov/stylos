import type { Snippet } from "svelte";
export type DropdownProps = {
    /** Density of the panel and its option rows. Dropdown Item Default inherits this size in Svelte; the owner configures optional band content and the external trigger to match. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** The option rows. A single-choice panel contains Dropdown Item Default rows with unique non-empty values. */
    contentSlot?: Snippet;
    /** Optional back band. The owner supplies its content and nested-navigation behaviour. */
    backSlot?: Snippet;
    /** Optional search band. The owner supplies the field and filtering behaviour. */
    searchSlot?: Snippet;
    /** Optional actions band. The owner supplies actions and staged-value behaviour. */
    actionsSlot?: Snippet;
    /** Listbox for plain selection options; group for native Checkbox and Toggle rows. The owner chooses matching behaviour. */
    contentRole?: "listbox" | "group";
    /** Identifier of the content group or listbox, available to the behaviour owner. */
    id?: string;
    /** The question this list answers. Supply a non-empty name. */
    accessibleName?: string;
    /** Optional CSS length overriding the panel maximum. By default the size profile clips after six and a half plain rows. */
    maxHeight?: string;
};

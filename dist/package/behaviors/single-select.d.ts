export type SingleSelectOptions = {
    id: string;
    value: string;
    accessibleName: string;
    onValueChange: (value: string) => void;
    disabled?: boolean;
    readOnly?: boolean;
    invalid?: boolean;
    required?: boolean;
    name?: string;
    form?: string;
    autocomplete?: string;
    labelIds?: string;
    descriptionIds?: string;
    onLabelChange?: (label: string) => void;
    onDisabledChange?: (disabled: boolean) => void;
    oninput?: (event: Event) => void;
    onchange?: (event: Event) => void;
    placement?: "bottom-start" | "bottom-end" | "top-start" | "top-end";
    /** Match the panel to the trigger's width (default). A compact trigger lets the panel size to its rows. */
    sameWidth?: boolean;
};
export declare function singleSelectBehavior(root: HTMLElement, options: SingleSelectOptions): {
    update(next: SingleSelectOptions): void;
    destroy(): void;
};

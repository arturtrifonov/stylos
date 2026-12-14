export type DropdownBehaviorOptions = {
    id: string;
    value: string;
    accessibleName: string;
    onValueChange: (value: string) => void;
    disabled?: boolean;
    placement?: "bottom-start" | "bottom-end" | "top-start" | "top-end";
    /** Match the panel to the trigger's width (default). */
    sameWidth?: boolean;
};
export declare function dropdownBehavior(root: HTMLElement, options: DropdownBehaviorOptions): {
    update(next: import("./single-select.ts").SingleSelectOptions): void;
    destroy(): void;
};

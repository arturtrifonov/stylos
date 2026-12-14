export type DropdownNavigationBehaviorOptions = {
    id: string;
    accessibleName: string;
    value: string;
    onValueChange: (value: string) => void;
    disabled?: boolean;
    placement?: "bottom-start" | "bottom-end" | "top-start" | "top-end";
};
export declare function dropdownNavigationBehavior(root: HTMLElement, initial: DropdownNavigationBehaviorOptions): {
    update(next: DropdownNavigationBehaviorOptions): void;
    destroy(): void;
};

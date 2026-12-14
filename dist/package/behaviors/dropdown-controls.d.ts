export type DropdownControlsBehaviorOptions = {
    id: string;
    accessibleName: string;
    disabled?: boolean;
    placement?: "bottom-start" | "bottom-end" | "top-start" | "top-end";
};
export declare function dropdownControlsBehavior(root: HTMLElement, initial: DropdownControlsBehaviorOptions): {
    update(next: DropdownControlsBehaviorOptions): void;
    destroy(): void;
};

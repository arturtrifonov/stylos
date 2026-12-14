export type CheckboxSelection = "false" | "true" | "mixed";
export type CheckboxOptions = {
    isChecked: CheckboxSelection;
    onChange: (selection: CheckboxSelection) => void;
};
export declare function checkboxBehavior(input: HTMLInputElement, initial: CheckboxOptions): {
    update(next: CheckboxOptions): void;
    destroy(): void;
};

export type RadioSelection = "false" | "true";
export type RadioOptions = {
    isChecked: RadioSelection;
    name?: string;
    form?: string;
    onChange: (selection: RadioSelection) => void;
};
export declare function radioBehavior(input: HTMLInputElement, initial: RadioOptions): {
    update(next: RadioOptions): void;
    destroy(): void;
};

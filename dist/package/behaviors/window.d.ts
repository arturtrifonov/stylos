export type WindowBehaviorOptions = {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    /** Modal only: a press that starts and ends on the backdrop closes the window. Default true. */
    closeOnBackdropClick?: boolean;
};
export declare function windowBehavior(root: HTMLDialogElement, initial: WindowBehaviorOptions): {
    update: (next: WindowBehaviorOptions) => void;
    destroy(): void;
};

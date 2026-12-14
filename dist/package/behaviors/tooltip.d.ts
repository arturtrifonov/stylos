type Placement = "top" | "bottom" | "left" | "right";
type Options = {
    id: string;
    placement: Placement;
};
type Size = "extra small" | "small" | "medium" | "large" | "extra large";
export declare function tooltipBehavior(root: HTMLElement, options: Options): {
    update(next: Options): void;
    destroy(): void;
};
/**
 * A control's own accessible name, shown on hover and keyboard focus — for an
 * icon-only control, whose name nobody can otherwise see. The text is the
 * name, so it is not linked as a description and is hidden from assistive
 * technology: a screen reader already reads it once, from the name. Empty
 * text shows nothing.
 */
export declare function nameTooltip(trigger: HTMLElement, initial: {
    id: string;
    text: string;
    size: Size;
}): {
    update: (next: typeof initial) => void;
    destroy(): void;
};
export {};

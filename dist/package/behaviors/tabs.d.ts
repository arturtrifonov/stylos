export type TabsBehaviorOptions = {
    /** Values of tabs moved out of the row, in document order. */
    onOverflowChange?: (values: string[]) => void;
};
/**
 * Which tabs stay in the row. Widths are in document order; the row holds
 * `capacity` without the overflow trigger and `overflowCapacity` beside it.
 * Returns the indices that stay visible, in document order.
 */
export declare function fitTabs(widths: number[], gap: number, capacity: number, overflowCapacity: number, selected?: number): number[];
export declare function tabsBehavior(root: HTMLElement, initial?: TabsBehaviorOptions): {
    update(next: TabsBehaviorOptions): void;
    destroy(): void;
};

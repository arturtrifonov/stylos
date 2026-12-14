import type { Snippet } from "svelte";
export declare const switcherContext: unique symbol;
export declare const tabsContext: unique symbol;
/** What Tabs Horizontal needs to offer a tab in its overflow menu. */
export interface TabEntry {
    value: string;
    label: string;
    disabled: boolean;
    icon?: Snippet;
}
export interface SelectionContext {
    value: () => string;
    size: () => "extra small" | "small" | "medium" | "large" | "extra large";
    tone?: () => "base" | "primary";
    disabled?: () => boolean;
    name?: () => string;
    form?: () => string | undefined;
    initialValue: string;
    select: (value: string, event: Event) => void;
    register?: (entry: () => TabEntry) => () => void;
}

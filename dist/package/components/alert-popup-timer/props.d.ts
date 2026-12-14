import type { Snippet } from "svelte";
export type AlertPopupTimerProps = {
    /** Five density presets. Typography, spacing, the counter, Undo and Close follow size; available width belongs to the host. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Bindable presence. Closing hides this notification and does not steal focus. */
    isOpen?: boolean;
    /** Required notification heading; only this text participates in live announcements. */
    headingText?: string;
    /** Show the content slot. */
    hasContent?: boolean;
    /** Notification details; no product-specific fallback copy is inserted. */
    children?: Snippet;
    /** Show the native dismiss action. */
    hasCloseButton?: boolean;
    /** Accessible name of the icon-only dismiss action. */
    closeAccessibleName?: string;
    /** Consumer selects urgency independently of visual type; initial static content may need an enclosing live region. */
    announcement?: "polite" | "assertive" | "off";
    /** Close event after the bound is open becomes false. */
    onclose?: (event: Event) => void;
    /** Show a consumer-owned Undo action. */
    hasUndoButton?: boolean;
    /** Label for the undo action. */
    undoButtonText?: string;
    /** Whether the action can be used now, as Button's state. disabled holds it until it can mean something, such as an Abort that waits a few seconds so it is not pressed by mistake; the notice and its timer are unchanged. */
    undoButtonState?: "default" | "disabled";
    /** Native click; restoring product state belongs to the consumer. */
    onundoclick?: (event: MouseEvent) => void;
    /** What the bar shows. remaining derives it from remaining time and duration; unknown is a wait with no known end, drawn as Progress Bar's moving stripes, and draws no counter. Added 2026-12-03 (owner decision, issue #107). */
    progress?: "remaining" | "unknown";
    /** Show the rounded remaining seconds and optional unit. Not drawn when progress is unknown. */
    hasTimerCounter?: boolean;
    /** Optional consumer-localized suffix, such as s or с. Empty shows only the number; no unit or uppercase conversion is added automatically. */
    timeUnit?: string;
    /** Total duration in seconds. Non-finite or negative values normalize to 0. Zero duration displays 0 with an empty progress track. The host owns the clock and expiry. Not read when progress is unknown. */
    duration?: number;
    /** Remaining seconds, including fractions. Clamped to 0 through duration; invalid values become 0. The count rounds up to a whole second while progress follows the precise remaining fraction. The component does not start a clock or dismiss itself. Not read when progress is unknown. */
    remainingTime?: number;
};

import type { Snippet } from "svelte";
export type AlertPopupProps = {
    /** The five current Figma density presets; the consumer owns available width. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Semantic notification type. Legacy Figma Info maps to default and Error maps to danger. */
    type?: "default" | "warning" | "danger" | "success";
    /** Bindable presence. Closing hides this notification and does not steal focus. */
    isOpen?: boolean;
    /** Show the heading. */
    hasHeading?: boolean;
    /** Notification heading. */
    headingText?: string;
    /** Show the consumer-configured decorative icon. */
    hasIcon?: boolean;
    /** Configured semantic mark; an unconfigured Figma placeholder is not a product icon. */
    icon?: Snippet;
    /** Show the content slot. */
    hasContent?: boolean;
    /** Notification details; no product-specific fallback copy is inserted. */
    children?: Snippet;
    /** Show primary and secondary actions. */
    hasButtons?: boolean;
    /** Primary action label; the consumer owns its effect. */
    primaryButtonText?: string;
    /** Secondary action label; the consumer owns its effect. */
    secondaryButtonText?: string;
    /** Show the native dismiss action. */
    hasCloseButton?: boolean;
    /** Accessible name of the icon-only dismiss action. */
    closeAccessibleName?: string;
    /** Consumer selects urgency independently of visual type; initial static content may need an enclosing live region. */
    announcement?: "polite" | "assertive" | "off";
    /** Native primary action click. */
    onprimaryclick?: (event: MouseEvent) => void;
    /** Native secondary action click. */
    onsecondaryclick?: (event: MouseEvent) => void;
    /** Close event after the bound is open becomes false. */
    onclose?: (event: Event) => void;
};

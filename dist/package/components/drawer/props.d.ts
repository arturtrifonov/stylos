import type { Snippet } from "svelte";
export type DrawerProps = {
    /** Which edge of the screen the drawer is attached to, and with it which side carries the border. A drawer on the right has its border on the left, because that is the side facing the page. The values are physical rather than logical, and deliberately so: leading and trailing swap in a right-to-left interface, and if this property swapped with them the border would end up on the outer edge, drawn against the screen instead of against the content it separates the panel from. Which side a panel comes from may well be mirrored in a right-to-left layout; that is the consumer choosing left or right, not the property meaning something different. */
    position?: "left" | "right";
    /** The width of the panel, and with it the spacing, the heading measure and the size the footer buttons and the close take. Chosen for the shape of the task rather than its importance — a wide drawer with one field in it reads as a mistake, and a narrow one with a record in it reads as a column. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** What the panel is for, as a phrase rather than a sentence. It is the only text the component guarantees and the first thing read, so a heading that names the container rather than the work — Details, Panel — spends the most valuable line on nothing. It wraps rather than truncates. */
    headingText?: string;
    /** Everything between the heading and the buttons, supplied by whoever places the drawer. It takes the height the header and footer leave, which is what makes it the part that scrolls. What is allowed in it is the composition recorded in children, which is nearly the whole library. */
    children?: Snippet;
    /** Shows the filled button at the right end of the footer — the action the drawer exists to complete. On by default, and off for a drawer that only shows something and has nothing to confirm. */
    hasPrimaryButton?: boolean;
    /** Shows the outlined button beside the primary one — the way out that is not the action, usually cancel. On by default. */
    hasSecondaryButton?: boolean;
    /** Shows a third action at the left end of the footer, apart from the pair. Off by default. The separation is the point: it is an action of a different kind rather than a third choice ranked below the other two, and putting it at the far end says so before the label is read. */
    hasTertiaryButton?: boolean;
    /** Bindable visibility. Close and Escape update it; the owner opens the window and closes it after successful actions. */
    isOpen?: boolean;
    /** Optional native dialog identifier; the heading association derives from it. */
    id?: string;
    /** Any CSS width, set from outside whatever the size (720px, 48rem, 60vw); the size's width is only the default. Size keeps the spacing, heading and button size. The viewport caps it. */
    width?: string;
    /** Localized name for the mandatory close control. */
    closeAccessibleName?: string;
    /** Localized primary action label. */
    primaryButtonText?: string;
    /** Tone of the primary Button Base in the footer, from Button's tone; primary by default, warning or danger for an answer that loses or removes something (issue #105). Added 2026-12-03 (owner decision). */
    primaryButtonTone?: "base" | "primary" | "warning" | "danger" | "success";
    /** State of the primary button: disabled holds the action until it can mean something, such as a form that is not yet valid. Added 2026-12-03 (owner decision). */
    primaryButtonState?: "default" | "disabled";
    /** Shows a mark before the primary button's label, as Button's has leading icon. Added 2026-12-03 (owner decision). */
    hasPrimaryButtonLeadingIcon?: boolean;
    /** Decorative Icon snippet before the primary button's label. */
    primaryButtonLeadingIcon?: Snippet;
    /** Shows a mark after the primary button's label, as Button's has trailing icon. Added 2026-12-03 (owner decision). */
    hasPrimaryButtonTrailingIcon?: boolean;
    /** Decorative Icon snippet after the primary button's label. */
    primaryButtonTrailingIcon?: Snippet;
    /** Native click on the primary Button. The owner handles the action and controls is open. */
    onprimaryclick?: (event: MouseEvent) => void;
    /** Localized secondary action label. */
    secondaryButtonText?: string;
    /** Tone of the secondary Button Outline in the footer, from Button's tone; base by default, a coloured way out is rare; the tone is there because the nested Button has it. Added 2026-12-03 (owner decision). */
    secondaryButtonTone?: "base" | "primary" | "warning" | "danger" | "success";
    /** State of the secondary button: disabled holds the action until it can mean something, such as a form that is not yet valid. Added 2026-12-03 (owner decision). */
    secondaryButtonState?: "default" | "disabled";
    /** Shows a mark before the secondary button's label, as Button's has leading icon. Added 2026-12-03 (owner decision). */
    hasSecondaryButtonLeadingIcon?: boolean;
    /** Decorative Icon snippet before the secondary button's label. */
    secondaryButtonLeadingIcon?: Snippet;
    /** Shows a mark after the secondary button's label, as Button's has trailing icon. Added 2026-12-03 (owner decision). */
    hasSecondaryButtonTrailingIcon?: boolean;
    /** Decorative Icon snippet after the secondary button's label. */
    secondaryButtonTrailingIcon?: Snippet;
    /** Native click on the secondary Button. Cancel closes the window unless the handler prevents default. */
    onsecondaryclick?: (event: MouseEvent) => void;
    /** Localized tertiary action label. */
    tertiaryButtonText?: string;
    /** Tone of the tertiary Button Ghost in the footer, from Button's tone; base by default, a coloured way out is rare; the tone is there because the nested Button has it. Added 2026-12-03 (owner decision). */
    tertiaryButtonTone?: "base" | "primary" | "warning" | "danger" | "success";
    /** State of the tertiary button: disabled holds the action until it can mean something, such as a form that is not yet valid. Added 2026-12-03 (owner decision). */
    tertiaryButtonState?: "default" | "disabled";
    /** Shows a mark before the tertiary button's label, as Button's has leading icon. Added 2026-12-03 (owner decision). */
    hasTertiaryButtonLeadingIcon?: boolean;
    /** Decorative Icon snippet before the tertiary button's label. */
    tertiaryButtonLeadingIcon?: Snippet;
    /** Shows a mark after the tertiary button's label, as Button's has trailing icon. Added 2026-12-03 (owner decision). */
    hasTertiaryButtonTrailingIcon?: boolean;
    /** Decorative Icon snippet after the tertiary button's label. */
    tertiaryButtonTrailingIcon?: Snippet;
    /** Native click on the tertiary Button. The owner handles the action and controls is open. */
    ontertiaryclick?: (event: MouseEvent) => void;
    /** Native dialog close event after dismissal completes. */
    onclose?: (event: Event) => void;
};

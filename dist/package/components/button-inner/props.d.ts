import type { Snippet } from "svelte";
export type ButtonInnerProps = {
    /** The configured Icon or Loader snippet that names the action on screen. It fills the footprint and is decorative for assistive technology; accessible name supplies the action's words. An unassigned icon renders nothing. */
    icon?: Snippet;
    /** Whether the local action is available. The browser derives hover, pressing and keyboard focus; disabled also suppresses activation and removes the tab stop. */
    state?: "default" | "disabled";
    /** Required consumer-supplied action name for aria-label, such as Clear field or Remove tag. The icon's name is not an action label; an optional surrounding Tooltip usually repeats these words. */
    accessibleName?: string;
    /** Native button id; the consumer keeps it unique. */
    id?: string;
    /** Space-separated supporting element ids for aria-describedby. */
    descriptionIds?: string;
    /** Native click callback for pointer, Enter and Space activation. This local-action button always uses type=button and does not submit its surrounding form. Disabled controls do not activate. */
    onclick?: (event: MouseEvent) => void;
};

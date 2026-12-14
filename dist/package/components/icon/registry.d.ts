import { type IconDrawing } from "./icons.ts";
/** A mark from @stylos/ui/icons/<name>: its drawing, and the name it answers to. */
export type RegisteredIcon = IconDrawing & {
    name: string;
};
/**
 * Makes each mark resolvable by its name. Pass the modules imported from
 * @stylos/ui/icons — a drawing from anywhere else is another preset, which
 * FND-ICONS-05 leaves to whoever chooses it.
 */
export declare function registerIcons(...marks: RegisteredIcon[]): void;
/** The drawing for a name, or undefined — which Icon renders as nothing (FND-ICONS-13). */
export declare function resolveIcon(name: string): IconDrawing | undefined;

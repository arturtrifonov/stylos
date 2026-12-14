import type { ModalProps } from "../components/modal/props.ts";
type $$ComponentProps = ModalProps & {
    kind: "modal" | "drawer";
    headingId: string;
    dismiss: () => void;
    position?: "left" | "right";
};
declare const WindowFrame: import("svelte").Component<$$ComponentProps, {}, "">;
type WindowFrame = ReturnType<typeof WindowFrame>;
export default WindowFrame;

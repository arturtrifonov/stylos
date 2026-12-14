import "./modal.css";
import type { ModalProps } from "./props.ts";
declare const Modal: import("svelte").Component<ModalProps, {}, "isOpen">;
type Modal = ReturnType<typeof Modal>;
export default Modal;

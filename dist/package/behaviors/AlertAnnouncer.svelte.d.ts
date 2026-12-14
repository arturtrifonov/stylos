type $$ComponentProps = {
    isOpen: boolean;
    politeness: "polite" | "assertive";
    headingText?: string;
    withContent?: boolean;
};
declare const AlertAnnouncer: import("svelte").Component<$$ComponentProps, {}, "">;
type AlertAnnouncer = ReturnType<typeof AlertAnnouncer>;
export default AlertAnnouncer;

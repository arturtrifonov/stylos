import { overlayHost, onOwnerDismiss } from "./overlay-host.js";
import { surfaceMotion } from "./surface-motion.js";
import * as tooltip from "@zag-js/tooltip";
import { VanillaMachine, normalizeProps, spreadProps } from "@zag-js/vanilla";
// Zag's state and value marks for the trigger. The trigger is the consumer's
// own control, which may style its own data-state (Button, Tab Item Icon) or
// be read by its value (Tabs); the tooltip leaves them alone.
const ownedByTrigger = new Set(["data-state", "data-value", "data-current", "data-expanded", "dir"]);
// The Svelte wrapper supplies elements and lifecycle; Zag owns interaction.
export function tooltipBehavior(root, options) {
    const positioner = root.querySelector(".stylos-tooltip-positioner");
    const content = positioner.querySelector(".stylos-tooltip");
    const trigger = root.firstElementChild;
    if (!trigger || trigger === positioner || root.children.length !== 2) {
        throw new Error("Tooltip needs one trigger element as its child.");
    }
    return connectTooltip(trigger, positioner, content, { ...options, describes: true }, () => root.append(positioner));
}
/**
 * A control's own accessible name, shown on hover and keyboard focus — for an
 * icon-only control, whose name nobody can otherwise see. The text is the
 * name, so it is not linked as a description and is hidden from assistive
 * technology: a screen reader already reads it once, from the name. Empty
 * text shows nothing.
 */
export function nameTooltip(trigger, initial) {
    const doc = trigger.ownerDocument;
    const positioner = doc.createElement("span");
    positioner.className = "stylos-tooltip-positioner";
    const content = doc.createElement("span");
    content.className = "stylos-tooltip";
    Object.entries({ "data-surface-layer": "2", "data-surface-attachment": "control", "data-type": "string",
        "data-tone": "base", "data-state": "closed", "aria-hidden": "true" })
        .forEach(([key, value]) => content.setAttribute(key, value));
    positioner.append(content);
    let connection;
    function apply(next) {
        content.dataset.size = next.size;
        content.textContent = next.text;
        if (next.text && !connection) {
            connection = connectTooltip(trigger, positioner, content, { id: next.id, placement: "bottom", describes: false }, () => positioner.remove());
        }
        else if (!next.text && connection) {
            connection.destroy();
            connection = undefined;
        }
    }
    apply(initial);
    return {
        update: apply,
        destroy() { connection?.destroy(); },
    };
}
function connectTooltip(trigger, positioner, content, initial, restore) {
    let options = initial;
    const doc = trigger.ownerDocument;
    const contentId = `stylos-tooltip-${options.id}`;
    const originalAttributes = new Map();
    let cleanTrigger = () => { };
    let cleanPositioner = () => { };
    let cleanContent = () => { };
    let pendingFocus;
    // Escape clipping ancestors; return the node before Svelte unmounts it.
    overlayHost(trigger).append(positioner);
    const motion = surfaceMotion(content);
    const machineProps = () => ({
        id: options.id,
        ids: { trigger: trigger.id || `stylos-tooltip-trigger-${options.id}`, content: contentId },
        getRootNode: () => doc,
        // Zag uses "interactive" for hover retention; content stays text-only.
        interactive: true,
        // Behavioural waits are independent from the Motion transition durations.
        openDelay: 400,
        closeDelay: 150,
        positioning: {
            placement: options.placement,
            gutter: Number.parseFloat(doc.defaultView.getComputedStyle(trigger).getPropertyValue("--stylos-dimension-gap-g-0_500")),
        },
    });
    const machine = new VanillaMachine(tooltip.machine, machineProps);
    function render() {
        const api = tooltip.connect(machine.service, normalizeProps);
        const triggerProps = Object.fromEntries(Object.entries(api.getTriggerProps())
            .filter(([key]) => !ownedByTrigger.has(key)));
        for (const key of Object.keys(triggerProps)) {
            if (!key.startsWith("on") && !originalAttributes.has(key)) {
                originalAttributes.set(key, trigger.getAttribute(key));
            }
        }
        if (!originalAttributes.has("aria-describedby")) {
            originalAttributes.set("aria-describedby", trigger.getAttribute("aria-describedby"));
        }
        const descriptions = (trigger.getAttribute("aria-describedby") ?? "")
            .split(/\s+/).filter((id) => id && id !== contentId);
        if (api.open && options.describes)
            descriptions.push(contentId);
        cleanTrigger = spreadProps(trigger, {
            ...triggerProps,
            "aria-describedby": descriptions.join(" ") || undefined,
            onfocusin(event) {
                // When focus moves between two triggers, Zag processes the close of
                // the one it left after this one has asked to open, and that close
                // clears the shared tooltip record, closing this one too. Ask once
                // the departure has settled, if focus is still here.
                clearTimeout(pendingFocus);
                pendingFocus = setTimeout(() => { if (trigger.contains(doc.activeElement))
                    triggerProps.onfocusin?.(event); });
            },
            onclick(event) {
                // A name stays true after the control is chosen. Keyboard activation
                // (arrows on a radio, Enter or Space) clicks with no detail; keep the
                // name in view there, so each segment reached by arrow shows its own.
                if (!options.describes && event.detail === 0)
                    return;
                // A click that closes the tooltip also cancels a focus-open still
                // waiting from the same focus change, so it does not reopen.
                clearTimeout(pendingFocus);
                triggerProps.onclick?.(event);
            },
            onpointerleave(event) {
                // Pointer departure must not remove a keyboard-focused description.
                if (!trigger.contains(doc.activeElement))
                    triggerProps.onpointerleave?.(event);
            },
            onfocusout(event) {
                triggerProps.onfocusout?.(event);
                // A guarded pointer departure can precede Escape/blur. Reset that
                // hover cycle once focus leaves so the next pointer entry can open.
                if (!trigger.contains(event.relatedTarget)) {
                    machine.send({ type: "pointer.leave" });
                }
            },
        });
        cleanPositioner = spreadProps(positioner, api.getPositionerProps());
        const contentProps = api.getContentProps();
        motion.update(api.open);
        cleanContent = spreadProps(content, {
            ...contentProps,
            // Keep the surface mounted so CSS can reverse interrupted fades.
            hidden: false,
            "aria-hidden": !api.open || !options.describes,
            style: { pointerEvents: api.open ? "auto" : "none" },
            onpointerleave(event) {
                if (!trigger.contains(doc.activeElement))
                    contentProps.onpointerleave?.(event);
            },
        });
    }
    render();
    const unsubscribe = machine.subscribe(render);
    machine.start();
    const stopOwnerDismiss = onOwnerDismiss(trigger, () => tooltip.connect(machine.service, normalizeProps).setOpen(false));
    // Zag's closing grace state does not track Escape. Dismiss it there too.
    const dismissClosing = (event) => {
        if (event.key === "Escape" && !event.isComposing && machine.service.state.matches("closing")) {
            tooltip.connect(machine.service, normalizeProps).setOpen(false);
        }
    };
    doc.addEventListener("keydown", dismissClosing, true);
    return {
        update(next) {
            options = { ...next, describes: options.describes };
            machine.updateProps(machineProps);
            const api = tooltip.connect(machine.service, normalizeProps);
            if (api.open)
                api.reposition({ placement: options.placement });
        },
        destroy() {
            clearTimeout(pendingFocus);
            stopOwnerDismiss();
            motion.destroy();
            unsubscribe();
            doc.removeEventListener("keydown", dismissClosing, true);
            machine.stop();
            cleanTrigger();
            cleanPositioner();
            cleanContent();
            for (const [key, value] of originalAttributes) {
                if (value === null)
                    trigger.removeAttribute(key);
                else
                    trigger.setAttribute(key, value);
            }
            restore();
        },
    };
}

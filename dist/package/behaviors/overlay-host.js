// BEH-OVERLAYS-01/04: anchored children stay inside their window's native
// dialog host, outside the clipped visual panel and inside its focus scope.
export function overlayHost(anchor) {
    return anchor.closest("[data-overlay-host]") ?? anchor.ownerDocument.body;
}
export function onOwnerDismiss(anchor, close) {
    const owner = anchor.closest("[data-overlay-host]");
    owner?.addEventListener("stylos-window-dismiss", close);
    return () => owner?.removeEventListener("stylos-window-dismiss", close);
}

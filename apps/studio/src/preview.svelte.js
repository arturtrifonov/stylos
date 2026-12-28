import { mount } from "svelte";
import "@stylos/ui/fonts.css";
import Preview from "../../examples/Preview.svelte";

const tokens = document.createElement("style");
document.head.append(tokens);
let view = $state.raw();
document.addEventListener("studio-preview", ({ detail }) => {
  const { css, sizes, density, theme, scene } = detail;
  if (css !== undefined) tokens.textContent = css;
  if (document.documentElement.dataset.theme !== theme) document.documentElement.dataset.theme = theme;
  if (document.body.dataset.density !== density) document.body.dataset.density = density;
  const first = !view;
  if (first || scene !== view.scene || sizes.length !== view.sizes.length || sizes.some((size, i) => size !== view.sizes[i])) {
    view = { sizes: [...sizes], scene };
  }
  if (first) {
    mount(Preview, {
      target: document.getElementById("app"),
      props: {
        get sizes() { return view.sizes; },
        get scene() { return view.scene; },
        initial: structuredClone(detail.inputs),
        oninputs: inputs => parent.postMessage({ type: "preview-inputs", inputs }, location.origin),
      },
    });
  }
});

// Zag observes the parent window as well. Editing Studio should not dismiss
// an open example list. Keep normal outside clicks and Escape in the example.
for (const name of ["pointerdown.outside", "focus.outside"]) {
  document.addEventListener(name, event => {
    if (parent !== window && event.detail?.target?.ownerDocument && event.detail.target.ownerDocument !== document) event.preventDefault();
  }, true);
}

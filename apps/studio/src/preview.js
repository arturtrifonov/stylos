import { mount } from "svelte";
import "@stylos/ui/fonts.css";
import Preview from "./Preview.svelte";

const tokens = document.createElement("style");
document.head.append(tokens);
let mounted = false;
window.addEventListener("message", event => {
  if (event.origin !== location.origin || event.source !== parent || event.data?.type !== "preview") return;
  const { css, sizes, density, theme } = event.data;
  if (tokens.textContent !== css) tokens.textContent = css;
  document.documentElement.dataset.theme = theme;
  document.body.dataset.density = density;
  if (!mounted) {
    mount(Preview, {
      target: document.getElementById("app"),
      props: {
        sizes, initial: event.data.inputs,
        oninputs: inputs => parent.postMessage({ type: "preview-inputs", inputs }, location.origin),
      },
    });
    mounted = true;
  }
});

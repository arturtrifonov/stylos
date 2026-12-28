// Browser-only experiment, excluded from the Studio bundle.
import { createEngine, contrastPair, previewOf } from "@stylos/engine";
import { renderProjectCss } from "../lib/css-output.mjs";
import { activePair, cellEdit } from "../engine/scenarios.mjs";
import { summary } from "../engine/benchmark.mjs";

// Compare the adapter's full output with patching changed declarations for a
// fixed rule structure. Include parsing and finding changes in the patch cost.
function patch(current, next) {
  if (current.length !== next.length) throw new Error("Rule count changed");
  for (const [i, rule] of Array.from(next).entries()) {
    const live = current[i];
    if (!rule.style) patch(live.cssRules, rule.cssRules);
    else {
      if (rule.selectorText !== live.selectorText || rule.style.length !== live.style.length) {
        throw new Error("Rule shape changed");
      }
      for (let index = 0; index < rule.style.length; index++) {
        const key = rule.style.item(index);
        const value = rule.style.getPropertyValue(key);
        if (value !== live.style.getPropertyValue(key)) live.style.setProperty(key, value);
      }
    }
  }
}

export async function run() {
  const { definition, cssMetadata } = await (await fetch("./api/system")).json();
  const { draft } = await (await fetch("./api/projects/stylos")).json();
  const engine = createEngine(definition);
  const doc = document.querySelector("iframe").contentDocument;
  doc.documentElement.dataset.theme = "dark";
  const tokens = [...doc.querySelectorAll("head style")].at(-1);
  const motion = doc.createElement("style");
  motion.textContent = "* { transition: none !important; animation: none !important }";
  doc.head.append(motion);
  const button = doc.querySelector("form .stylos-button");
  const panel = doc.querySelector(".stylos-dropdown");
  if (doc.querySelector(".stylos-select-trigger").getAttribute("aria-expanded") !== "true") {
    throw new Error("Open the list before profiling");
  }
  const styles = () => [button.offsetHeight, getComputedStyle(button).backgroundColor, panel.offsetWidth].join();
  styles();
  const samples = {};
  for (let i = -20; i < 100; i++) {
    function mark(key, start) {
      const now = performance.now();
      if (i >= 0) (samples[key] ??= []).push(now - start);
      return now;
    }
    const start = performance.now();
    const edited = engine.editPalette(draft.configuration, cellEdit(50 + (i + 20) / 6));
    let at = mark("edit", start);
    const system = engine.resolve(edited.configuration);
    mark("resolve", at);
    previewOf(system);
    contrastPair(system, "dark", activePair);
    at = mark("live", start);
    const css = renderProjectCss(system, cssMetadata);
    mark("css", at);
    const before = tokens.textContent;
    tokens.textContent = css;
    const expected = styles();
    mark("withLayout", start);
    tokens.textContent = before;
    styles();
    at = performance.now();
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    patch(tokens.sheet.cssRules, sheet.cssRules);
    const actual = styles();
    mark("patch", at);
    if (actual !== expected) throw new Error("CSS patch changed the result");
    tokens.textContent = before;
    styles();
    at = performance.now();
    tokens.textContent = css;
    styles();
    mark("replace", at);
  }
  return Object.fromEntries(Object.entries(samples).map(([name, values]) => [name, summary(values)]));
}

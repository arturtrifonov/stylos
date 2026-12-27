import * as api from "@stylos/engine";
import { renderProjectCss } from "../lib/css-output.mjs";
import { scenarios, compare, checkExamples, primary } from "./scenarios.mjs";
import { benchmark } from "./benchmark.mjs";

const tokens = document.querySelector("#tokens");
const button = document.querySelector("button");
function apply(css) {
  tokens.textContent = css;
  // Force style and layout. The measurement ends before paint.
  return button.getBoundingClientRect().height;
}

function checkButton(name, { css, system }) {
  for (const mode of ["light", "dark"]) {
    document.documentElement.dataset.theme = mode;
    const { value: hex, alpha } = system.semantics.roles[primary][mode];
    const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(", ");
    const { components } = system.geometry.byDensity.regular;
    const height = apply(css);
    const style = getComputedStyle(button);
    for (const [component, selector] of Object.entries({
      "input search": ".stylos-input-search-field > input", "text area": ".stylos-text-area-field > textarea",
      "tag interactive": ".stylos-tag-interactive-fill",
      button: ".stylos-button", input: ".stylos-input-text-field > input", select: ".stylos-select-trigger",
      dropdown: ".stylos-dropdown", "dropdown item": ".stylos-dropdown-item-default",
      "button icon": ".stylos-button-icon", "button inner": ".stylos-button-inner", tag: ".stylos-tag-fill",
    })) {
      compare(components[component + "/radius"].values[2] + "px",
        getComputedStyle(document.querySelector(selector)).borderTopLeftRadius, name + "/" + component + "/radius");
    }
    if (name === "corners") compare("none", style.boxShadow, name + "/shadow");
    for (const box of document.querySelectorAll('[data-surface-layer="1"]')) {
      const key = name + "/" + box.className;
      compare(name === "corners", getComputedStyle(box, "::before").boxShadow === "none", key + "/shadow");
      compare(false, getComputedStyle(box, "::after").boxShadow === "none", key + "/halo");
    }
    compare(components["button/height"].values[2], height, name + "/height");
    compare(components["button/padding"].values[2] + "px", style.paddingLeft, name + "/padding");
    compare(alpha === 1 ? `rgb(${rgb})` : `rgba(${rgb}, ${alpha})`, style.backgroundColor, name + "/" + mode + "/fill");
  }
}

function checkRound({ system }) {
  // A size nested under density must not inherit the root's already resolved radius.
  const input = document.querySelector(".stylos-text-area");
  const area = input.querySelector("textarea");
  for (const [density, data] of Object.entries(system.geometry.byDensity)) {
    input.parentElement.dataset.density = density;
    system.geometry.sizes.forEach((size, i) => {
      input.dataset.size = size;
      button.dataset.size = size;
      button.dataset.density = density;
      const expected = data.rows["object/height"][i] / 2 + "px";
      for (const element of [area, button]) {
        compare(expected, getComputedStyle(element).borderTopLeftRadius, density + "/" + size + "/round");
      }
    });
  }
  delete input.parentElement.dataset.density;
  delete input.dataset.size;
  delete button.dataset.density;
  button.dataset.size = "medium";
}

function run({ definition, cssMetadata, revisions, expected }) {
  const runtime = { api, definition, engine: api.createEngine(definition), css: system => renderProjectCss(system, cssMetadata) };
  if (!expected) return [1, 5, 10].map(factor => benchmark(runtime, revisions[0].configuration, factor, apply));
  const names = [];
  scenarios(runtime, revisions, (name, output) => {
    checkExamples(name, output);
    compare(expected[name], output, "Chrome/" + name);
    checkButton(name, output);
    if (name === "family-round") checkRound(output);
    names.push(name);
  });
  compare(Object.keys(expected), names, "Chrome/checkpoints");
  return names;
}

let report;
try {
  report = { result: run(JSON.parse(document.querySelector("#data").textContent)) };
} catch (error) {
  report = { error: error.stack || String(error) };
}
document.body.textContent = "RESULT:" + encodeURIComponent(JSON.stringify(report));

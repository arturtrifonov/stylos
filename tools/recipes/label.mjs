// How the system makes a label: the name of a control, the mark of a required one, and a
// line under the name. What a certain label looks like is in the `look` of its contract.

import { camelName, typeName } from "../build-ui-types.mjs";
import { MADE_AS, colorAt, valuesOf } from "../lib/look.mjs";
import { slugPath } from "../lib/registry.mjs";
import { checkProperties, classOf, colorRules, header, ownNames, propOf, rowVar, sheet } from "./shared.mjs";

const { places, states } = MADE_AS.label;
/** What the recipe writes by itself. The two texts are the parts of the look. */
const KNOWN = ["is required", "has additional text", "size", "state", "validation", "html for", "additional text id", "label text id"];
const SIZES = ["gap", "text", "text_secondary"];
/** A space before the mark that does not break the line. */
const MARK = "\u00A0*";

function css(entry) {
  const { look } = entry;
  const className = classOf(entry);
  const { own, use } = ownNames(className);
  const { rule, text } = sheet(entry);
  const validations = valuesOf(entry, "validation");
  const select = (state, validation) => `.${className}${state === "default" ? "" : `[data-state="${state}"]`}` +
    (validation ? `[data-validation="${validation}"]` : "");
  const { start, rules } = colorRules(entry, { places, states, by: "validation", values: validations, select, removed: ["marker"] });
  const line = "> span:not([aria-hidden], [data-label-text])";

  rule(`.${className}`, [
    ...SIZES.map((size) => `${own(size)}: ${rowVar(look[size])}`),
    ...start,
    "box-sizing: border-box",
    "display: block",
    "font-family: var(--stylos-font-family-normal)",
    "font-weight: var(--stylos-font-weight-emphasis)",
    `font-size: ${use("text")}`,
    `line-height: ${use("text")}`,
    "letter-spacing: var(--stylos-font-letter-spacing-style-normal)",
    `color: ${use("text color")}`,
  ]);
  rule(`.${className} > span[aria-hidden]`, [`color: ${use("marker color")}`]);
  rule(`.${className} ${line}`, [
    "display: block",
    `margin-block-start: ${use("gap")}`,
    "font-weight: var(--stylos-font-weight-base)",
    `font-size: ${use("text_secondary")}`,
    `line-height: ${use("text_secondary")}`,
    `color: ${use("text_secondary color")}`,
  ]);
  for (const [selector, lines] of rules) rule(selector, lines);
  // A mark without a colour is not drawn, and takes no place.
  for (const state of states) {
    const without = validations.filter((validation) => !colorAt(look, "marker", { state, validation }));
    const selectors = without.length === validations.length ? [select(state)] : without.map((validation) => select(state, validation));
    if (selectors.length) rule(selectors.map((selector) => `${selector} > span[aria-hidden]`), ["display: none"]);
  }
  return text();
}

function svelte(entry) {
  const [name, line] = entry.look.parts.map(camelName);
  checkProperties(entry, [...KNOWN, ...entry.look.parts], KNOWN);
  return `<!-- ${header(entry)} -->
<script lang="ts">
  import "./${slugPath(entry.id)}.css";
  import type { ${typeName(entry.id)} } from "./props.ts";

  let {
${entry.api.map((property) => `    ${propOf(property)},`).join("\n")}
  }: ${typeName(entry.id)} = $props();

  // A result of a check is a message, so it brings the line with it.
  const showsLine = $derived(validation !== "off" || hasAdditionalText);
</script>

<!-- svelte-ignore a11y_label_has_associated_control -- whoever uses the label ties it to its control. -->
<label
  for={htmlFor}
  class="${classOf(entry)}"
  data-size={size}
  data-state={state}
  data-validation={validation}
  data-is-required={isRequired}
  data-has-additional-text={hasAdditionalText}
>{#if labelTextId}<span id={labelTextId} data-label-text>{${name}}</span>{:else}{${name}}{/if}{#if isRequired}<span aria-hidden="true">{"\\u00A0*"}</span>{/if}{#if showsLine}<span id={additionalTextId}>{${line}}</span>{/if}</label>
`;
}

/** One set. A disabled label has no result of a check, so it has one variant for each size. */
function sets(entry, { own, description }) {
  const { look } = entry;
  const [name, line] = look.parts;
  const of = (property) => entry.api.find((item) => item.name === property);
  const validations = valuesOf(entry, "validation");
  const looks = states.flatMap((state) => (state === "disabled" ? ["off"] : validations).map((validation) => ({ state, validation })));
  return [{
    page: entry.id,
    name: entry.id,
    description,
    axes: { size: valuesOf(entry, "size"), state: states, validation: validations },
    start: { size: of("size").default, state: states[0], validation: "off" },
    across: ["state", "validation"],
    mode: { collection: "size", axis: "size" },
    properties: [
      { name, type: "TEXT", value: of(name).default },
      { name: "is required", type: "BOOLEAN", value: of("is required").default },
      { name: "has additional text", type: "BOOLEAN", value: of("has additional text").default },
      { name: line, type: "TEXT", value: of(line).default },
    ],
    colorsBy: ["state", "validation"],
    colors: Object.fromEntries(looks.map((at) => [`${at.state}/${at.validation}`,
      Object.fromEntries(places.map((place) => [place, colorAt(look, place, at)]).map(([place, color]) => [place, color && `color:${color}`]))])),
    // The width is only that of the drawing: a label is as wide as its place.
    frame: { direction: "column", width: 220, gap: own("gap") },
    parts: [
      { type: "row", name: "name", parts: [
        { type: "text", name, property: name, size: own("text"), weight: "font:weight/emphasis", color: "text" },
        { type: "text", name: "required", text: MARK, shownBy: "is required", size: own("text"), weight: "font:weight/emphasis", color: "marker" },
      ] },
      { type: "text", name: line, property: line, width: "fill", size: own("text secondary"), weight: "font:weight/base", color: "text_secondary",
        shownBy: "has additional text", alwaysIn: { validation: validations.filter((validation) => validation !== "off") } },
    ],
  }];
}

export const label = { css, svelte, sets };

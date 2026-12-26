// How the system makes a list: the panel, the options in it, and the bands above and below
// them. What a certain list looks like is in the `look` block of its contract.

import { camelName, typeName } from "../build-ui-types.mjs";
import { MADE_AS, colorAt, valuesOf } from "../lib/look.mjs";
import { slugPath } from "../lib/registry.mjs";
import { LOOK_SIZES } from "../lib/version.mjs";
import { checkProperties, classOf, colorVar, header, ownNames, propOf, rowVar, sheet, sizeContext } from "./shared.mjs";

const { places, states: [rest] } = MADE_AS.list;
/** The bands: the slot of each one, and the class that behaviour knows it by. */
const BANDS = { back: "back slot", search: "search slot", actions: "actions slot" };
const KNOWN = ["size", "content slot", ...Object.values(BANDS), "content role", "id", "accessible name", "max height"];
/** How many options stand in the drawing. */
const DRAWN = 6;

function css(entry, { inner }) {
  const { look } = entry;
  const className = classOf(entry);
  const { own, use } = ownNames(className);
  // The shadow, the bar for scrolling, how the list comes and goes, and one list in place of another.
  const { rule, note, text } = sheet(entry, ["surface", "scrollbar", "surface-motion", "dropdown-navigation"], [look.option]);
  const box = `.${className}`;
  const option = inner("option").look;
  const line = "var(--stylos-border-width-normal)";
  const color = (place) => colorVar(colorAt(look, place, { state: rest }));
  // The last option is cut, so a person sees that the list goes on.
  const gaps = Math.floor(look.visible_options) - 1;

  rule(box, [
    ...Object.keys(LOOK_SIZES).filter((size) => look[size]).map((size) => `${own(size)}: ${rowVar(look[size])}`),
    `${own("option")}: calc(${rowVar(option.icon)} + 2 * ${rowVar(option.padding_block)})`,
    "display: flex",
    "flex-direction: column",
    "box-sizing: border-box",
    "width: 100%",
    "min-height: 0",
    `max-height: var(${own("height-limit")}, calc(${look.visible_options} * ${use("option")} + ${gaps} * ${use("padding")} + ${use("padding")} + ${use("padding_end")} + 2 * ${line}))`,
    `border: ${line} solid ${color("border")}`,
    `border-radius: ${use("radius")}`,
    `background-color: ${color("fill")}`,
    "box-shadow: var(--_stylos-surface-shadow)",
    "overflow: hidden",
  ]);
  rule(`${box}-options`, [
    "display: flex", "flex-direction: column", "flex: 1 1 auto", "min-height: 0", "margin: 0",
    `padding: ${use("padding")}`, `padding-block-end: ${use("padding_end")}`, `gap: ${use("padding")}`,
    "list-style: none", "overflow: auto", "outline: none",
  ]);
  const [back, search, actions] = Object.keys(BANDS).map((band) => `${box}-${band}`);
  rule([back, search, actions], ["flex: none", `padding: ${use("band_padding")}`]);
  rule([back, search], [`border-bottom: ${line} solid ${color("divider")}`]);
  note("The way back is an option too, so it stands on one line with the options under it.");
  rule(back, [`padding: ${use("back_padding")} ${use("padding")}`]);
  rule(actions, ["display: flex", "align-items: center", "justify-content: flex-end", `gap: ${use("band_gap")}`, `border-top: ${line} solid ${color("divider")}`]);

  note("Whoever opens the list places it, and says here whether it is there.");
  rule("[data-dropdown-positioner][hidden]", ["display: none"]);
  rule("[data-dropdown-positioner][data-state]", ["pointer-events: none"]);
  rule('[data-dropdown-positioner][data-state="open"]', ["pointer-events: auto"]);
  return text();
}

function svelte(entry) {
  checkProperties(entry, KNOWN, KNOWN);
  const className = classOf(entry);
  const context = sizeContext(entry);
  const content = camelName("content slot");
  const band = (name) => `{#if ${camelName(BANDS[name])}}<div class="${className}-${name}">{@render ${camelName(BANDS[name])}()}</div>{/if}`;
  const options = (role, more = "") => `<ul class="${className}-options stylos-scrollbar" data-scrollbar-size="small" data-scrollbar-position="absolute"
      {id} role="${role}" aria-label={accessibleName || undefined}${more}>
      {#if ${content}}{@render ${content}()}{/if}
    </ul>`;
  return `<!-- ${header(entry)} -->
<script lang="ts">
  import { setContext } from "svelte";
  import { ${context} } from "./context.ts";
  import "./${slugPath(entry.id)}.css";
  import type { ${typeName(entry.id)} } from "./props.ts";

  let {
${entry.api.map((property) => `    ${propOf(property)},`).join("\n")}
  }: ${typeName(entry.id)} = $props();

  // Every option takes the size of its list.
  setContext(${context}, () => size);
</script>

<div class="${className}" data-surface-layer="${entry.look.colors.layer}" data-surface-attachment="control" data-size={size}
  style:--_${className}-height-limit={maxHeight || undefined}>
  ${band("back")}
  ${band("search")}
  {#if contentRole === "listbox"}
    ${options("listbox", ' tabindex="0"')}
  {:else}
    ${options("group")}
  {/if}
  ${band("actions")}
</div>
`;
}

/** The file through which the options learn the size of the list. */
const files = (entry) => [["context.ts", `// ${header(entry)}\nexport const ${sizeContext(entry)} = Symbol(${JSON.stringify(`${classOf(entry)}-size`)});\n`]];

/** One set, with six options to start with. A designer puts others in their place. */
function sets(entry, { own, description, inner }) {
  const { look } = entry;
  const option = inner("option");
  const label = option.look.parts.find((name) => option.api.some((item) => item.name === name && item.kind === "text"));
  const row = (name, text) => ({
    type: "component", name, page: option.id, set: option.id, variant: "option", axes: ["size"], width: "fill", texts: { [label]: text },
  });
  const [back, search, actions] = Object.entries(BANDS).map(([band, slot]) => ({ type: "slot", name: slot, shownBy: `has ${band}`, width: "fill", border: "divider" }));
  const band = { padding: own("band padding"), top: own("band padding"), bottom: own("band padding") };
  return [{
    page: entry.id,
    name: entry.id,
    description,
    axes: { size: valuesOf(entry, "size") },
    start: { size: entry.api.find(({ name }) => name === "size").default },
    mode: { collection: "size", axis: "size" },
    properties: Object.keys(BANDS).map((name) => ({ name: `has ${name}`, type: "BOOLEAN", value: false })),
    colorsBy: ["size"],
    colors: Object.fromEntries(valuesOf(entry, "size").map((size) => [size, {
      ...Object.fromEntries(places.map((place) => [place, `color:${colorAt(look, place, { state: rest })}`])),
      shadow: look.colors.layer ? `elevation/${look.colors.layer}` : null,
      option: Object.fromEntries(option.api.filter(({ name, kind }) => ["state", "is selected"].includes(name) && kind === "variant").map(({ name, default: value }) => [name, value])),
    }])),
    // The width is only that of the drawing: a list is as wide as what opens it.
    frame: { direction: "column", width: 220, radius: own("radius"), fill: "fill", border: "border", takesBorder: true, shadow: "shadow", clip: true },
    parts: [
      { ...back, borderAt: "bottom", padding: own("padding"), top: own("back padding"), bottom: own("back padding"), parts: [row("back", "Back")] },
      { ...search, borderAt: "bottom", ...band, parts: [] },
      { type: "slot", name: "content slot", direction: "column", width: "fill", padding: own("padding"), top: own("padding"), bottom: own("padding end"), gap: own("padding"),
        parts: Array.from({ length: DRAWN }, (_, i) => row(`option ${i + 1}`, `Option ${i + 1}`)) },
      { ...actions, borderAt: "top", ...band, gap: own("band gap"), align: "end", parts: [] },
    ],
  }];
}

export const list = { css, svelte, sets, files };

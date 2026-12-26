// How the system makes an option of a list: the row, its texts, its icon and the mark of a
// chosen one. What a certain option looks like is in the `look` block of its contract.

import { camelName, pascalName, typeName } from "../build-ui-types.mjs";
import { FOCUS, MADE_AS, colorAt, valuesOf } from "../lib/look.mjs";
import { OVERHANG } from "../lib/size-levels.mjs";
import { slugPath } from "../lib/registry.mjs";
import { LOOK_SIZES } from "../lib/version.mjs";
import { checkProperties, classOf, colorRules, colorVar, header, ownNames, propOf, rowVar, sheet, sizeContext } from "./shared.mjs";

const { places, states } = MADE_AS.option;
/** What the recipe writes by itself. The rest are the parts of the look. */
const KNOWN = ["interaction", "onclick", "size", "state", "is selected", "value"];

/** One icon before the texts, the label, the line under it, and the mark of a chosen option. */
function read(entry) {
  const { parts } = entry.look;
  const kindOf = (name) => entry.api.find((item) => item.name === name)?.kind;
  const [icon, label, line] = parts;
  if (parts.length !== 4 || kindOf(icon) !== "instance" || kindOf(label) !== "text" || kindOf(line) !== "text" || parts[3] !== "is selected") {
    throw new Error(`${entry.file}: "option" takes one icon, two texts and the mark of a chosen option, in this order`);
  }
  const shownBy = (name) => entry.api.find(({ kind, controls }) => kind === "boolean" && controls?.includes(name))?.name;
  for (const name of [icon, line]) if (!shownBy(name)) throw new Error(`${entry.file}: "option" needs a boolean property that shows ${name}`);
  checkProperties(entry, [...KNOWN, icon, label, line, shownBy(icon), shownBy(line)], KNOWN);
  // The parts have the name of the family, because behaviour finds every kind of option by it.
  return { icon, label, line, shownBy, className: classOf(entry), family: `stylos-${slugPath(entry.family ?? entry.id)}` };
}

function css(entry) {
  const { look } = entry;
  const { className, family } = read(entry);
  const { own, use } = ownNames(className);
  const { rule, note, text } = sheet(entry, [], ["Icon"]);
  const row = `.${className}`;
  const chosen = '[data-is-selected="true"]';
  const off = '[data-state="disabled"]';
  const quick = (what) => `transition: ${what} var(--stylos-motion-duration-micro) var(--stylos-motion-easing-linear)`;
  const select = (state, value) => `${row}${value ? `[data-is-selected="${value}"]` : ""}` +
    { default: "", hover: `:not(${off}):hover`, active: `:not(${off}):active`, disabled: off }[state];
  const { start, rules } = colorRules(entry, { places, states, by: "is selected", values: valuesOf(entry, "is selected"), select });

  rule(row, [
    ...Object.keys(LOOK_SIZES).filter((size) => look[size]).map((size) => `${own(size)}: ${rowVar(look[size])}`),
    `${own("overhang")}: max(${OVERHANG.least}px, round(calc(${use("icon")} / ${OVERHANG.part}), 1px))`,
    `${own("text inset")}: calc((${use("icon")} - ${use("text")}) / 2)`,
    `--stylos-icon-footprint: ${use("icon")}`,
    ...start,
    "position: relative",
    "display: flex",
    "flex: none",
    "align-items: flex-start",
    "box-sizing: border-box",
    "width: 100%",
    "min-width: 0",
    `padding-block: ${use("padding_block")}`,
    `padding-inline: ${use("padding")}`,
    `gap: ${use("gap")}`,
    `border-radius: ${use("radius")}`,
    `background-color: ${use("fill color")}`,
    `color: ${use("text color")}`,
    "font-family: var(--stylos-font-family-normal)",
    "font-weight: var(--stylos-font-weight-emphasis)",
    `font-size: ${use("text")}`,
    `line-height: ${use("text")}`,
    "font-stretch: normal",
    "letter-spacing: var(--stylos-font-letter-spacing-style-normal)",
    "cursor: pointer",
    quick("background-color"),
  ]);
  rule(`button${row}`, ["margin: 0", "border: 0", "text-align: start"]);
  rule(`button${row}:focus`, ["outline: none"]);
  for (const [selector, lines] of rules) rule(selector, lines);
  rule(`${row}${off}`, ["cursor: default"]);

  note("The drawing of an icon is narrower than its square, so an icon at the edge moves out by a tenth.");
  rule(`${row}[data-leading-icon]`, [`padding-inline-start: calc(${use("padding")} - ${use("overhang")})`]);
  rule(`${row}${chosen}`, [`padding-inline-end: calc(${use("padding")} - ${use("overhang")})`]);
  rule(`${row} > .stylos-icon:last-child`, ["display: none"]);
  rule(`${row}${chosen} > .stylos-icon:last-child`, ["display: block"]);

  note("A line is as high as the icon, so the two stand level. Each text is cut at the end, and lends the\n" +
    " * space above and below it to the letters that are higher or lower than their line. Other kinds\n" +
    " * of options have parts with the same names, so each rule begins with this one.");
  rule(`${row} > .${family}-content`, ["display: flex", "flex-direction: column", "flex: 1", "min-width: 0", `padding-block: ${use("text inset")}`, `gap: ${use("line_gap")}`]);
  const [name, more] = ["label", "additional"].map((part) => `${row} > .${family}-content > .${family}-${part}`);
  rule([name, more], [
    "display: block", `padding-block: ${use("text inset")}`, `margin-block: calc(-1 * ${use("text inset")})`,
    "white-space: nowrap", "overflow: hidden", "text-overflow: ellipsis",
  ]);
  rule(more, [
    "font-weight: var(--stylos-font-weight-base)", `font-size: ${use("text_secondary")}`, `line-height: ${use("text_secondary")}`, `color: ${use("text_secondary color")}`,
  ]);

  const thick = (name) => rowVar(`border/${name}`);
  note("The ring stands inside the option. A list cuts what lies outside it, and in small sizes it has\n" +
    " * less space around its options than a ring needs. The empty alternative text keeps this box out\n" +
    " * of the accessibility tree, and an older browser takes the plain line before it.");
  rule(`${row}::after`, [
    'content: ""', 'content: "" / ""', "position: absolute", "inset: 0",
    `outline: ${thick(FOCUS.width)} solid ${colorVar(FOCUS.color)}`,
    `outline-offset: calc(-1 * ${thick(FOCUS.width)})`,
    "border-radius: inherit", "pointer-events: none", "opacity: 0", quick("opacity"),
  ]);
  note("The list keeps the focus of the page, and says with an attribute which option the keys are on.");
  rule([`[role="listbox"]:focus-visible ${row}[data-highlighted]:not(${off})::after`, `button${row}:focus-visible:not(${off})::after`], ["opacity: 1"]);
  rule([row, `${row}::after`], ["transition: none"], "@media (prefers-reduced-motion: reduce)");
  note("Forced colours repaint a fill as the page, so a chosen option takes the system's own pair.");
  rule(`${row}${chosen}`, ["background-color: Highlight", "color: HighlightText"], "@media (forced-colors: active)");
  rule(`${row}${off}`, ["color: GrayText"], "@media (forced-colors: active)");
  return text();
}

function svelte(entry, { outer }) {
  const { look } = entry;
  const { icon, label, line, shownBy, className, family } = read(entry);
  const list = outer("option");
  const [lead, name, more, showsLead, showsMore] = [icon, label, line, shownBy(icon), shownBy(line)].map(camelName);
  // An option stands in one list, and the size of that list is the one that counts.
  const size = list ? "resolvedSize" : "size";
  const props = entry.api.map((property) => `    ${property.name === "size" && list ? "size" : propOf(property)},`);
  const shared = `data-size={${size}} data-state={state} data-value={value} data-label={${name}}
    data-is-selected={isSelected}`;
  return `<!-- ${header(entry)} -->
<script lang="ts">
${[
    list && '  import { getContext } from "svelte";',
    list && `  import { ${sizeContext(list)} } from "../${slugPath(list.id)}/context.ts";`,
    `  import "./${slugPath(entry.id)}.css";`,
    '  import Icon from "../icon/Icon.svelte";',
    `  import type { ${typeName(entry.id)} } from "./props.ts";`,
  ].filter(Boolean).join("\n")}

  let {
${props.join("\n")}
  }: ${typeName(entry.id)} = $props();
${list ? `
  const listSize = getContext<() => ${typeName(entry.id)}["size"]>(${sizeContext(list)});
  const resolvedSize = $derived(listSize?.() ?? size ?? ${JSON.stringify(entry.api.find((item) => item.name === "size").default)});` : ""}
  const instanceId = $props.id();
  const lineId = \`dropdown-action-\${instanceId}-description\`;
  const shownIcon = $derived(${showsLead} ? ${lead} : undefined);
</script>

{#snippet content()}
  {@render shownIcon?.()}
  <span class="${family}-content">
    <span class="${family}-label">{${name}}</span>
    {#if ${showsMore}}<span class="${family}-additional" id={interaction === "action" ? lineId : undefined}>{${more}}</span>{/if}
  </span>
  <Icon name="${look.marks.true}" />
{/snippet}

{#if interaction === "action"}
  <li role="presentation">
    <button class="${family} ${className}" type="button"
      ${shared.replaceAll("\n", "\n  ")}
      data-leading-icon={shownIcon ? "" : undefined}
      disabled={state === "disabled"} aria-label={${name}}
      aria-describedby={${showsMore} ? lineId : undefined}
      aria-pressed={value ? isSelected === "true" : undefined} {onclick}>
      {@render content()}
    </button>
  </li>
{:else}
  <li class="${family} ${className}" role="option"
    ${shared} data-disabled={state === "disabled" ? "" : undefined}
    data-leading-icon={shownIcon ? "" : undefined}
    aria-selected={isSelected === "true"} aria-disabled={state === "disabled" ? "true" : undefined}>
    {@render content()}
  </li>
{/if}
`;
}

/** One set. The option keeps its place for the icon and the mark only where they are shown. */
function sets(entry, { own, measure, description }) {
  const { look } = entry;
  const { icon, label, line, shownBy } = read(entry);
  const of = (property) => entry.api.find((item) => item.name === property);
  const [sizes, chosen] = [valuesOf(entry, "size"), valuesOf(entry, "is selected")];
  // The ring is drawn around a box that is smaller than the option by the width of the ring.
  const [width, corner] = [measure("border", FOCUS.width), measure("radius", look.radius.replace("radius/", ""))];
  const round = measure.nameOf("radius", corner - width);
  if (!round) throw new Error(`${entry.file}: no radius is ${corner - width}, which the focus ring needs inside ${look.radius}`);
  return [{
    page: entry.id,
    name: entry.id,
    description,
    axes: { size: sizes, state: states, "is selected": chosen },
    start: { size: of("size").default, state: states[0], "is selected": of("is selected").default },
    across: ["state", "is selected"],
    mode: { collection: "size", axis: "size" },
    properties: [
      { name: "is focused", type: "BOOLEAN", value: false },
      { name: shownBy(icon), type: "BOOLEAN", value: of(shownBy(icon)).default },
      { name: icon, type: "INSTANCE_SWAP" },
      { name: label, type: "TEXT", value: of(label).default },
      { name: shownBy(line), type: "BOOLEAN", value: of(shownBy(line)).default },
      { name: line, type: "TEXT", value: of(line).default },
    ],
    colorsBy: ["state", "is selected"],
    colors: Object.fromEntries(states.flatMap((state) => chosen.map((value) => [`${state}/${value}`,
      Object.fromEntries(places.map((place) => [place, colorAt(look, place, { state, "is selected": value })]).map(([place, color]) => [place, color && `color:${color}`]))]))),
    // The width is only that of the drawing: an option is as wide as its list.
    frame: { width: 220, padding: own("padding"), top: own("padding block"), bottom: own("padding block"), gap: own("gap"), across: "start", radius: own("radius"), fill: "fill" },
    parts: [
      { type: "icon", name: icon, property: icon, shownBy: shownBy(icon), size: own("icon"), width: own("icon place"), align: "end", color: "text" },
      { type: "row", name: "texts", direction: "column", width: "fill", top: own("text inset"), bottom: own("text inset"), gap: own("line gap"), parts: [
        { type: "text", name: label, property: label, size: own("text"), weight: "font:weight/emphasis", width: "fill", cut: true, color: "text" },
        { type: "text", name: line, property: line, shownBy: shownBy(line), size: own("text secondary"), weight: "font:weight/base", width: "fill", cut: true, color: "text_secondary" },
      ] },
      { type: "icon", name: "check", icon: look.marks.true, size: own("icon"), width: own("icon place"), align: "start", color: "text", onlyIn: { "is selected": ["true"] } },
      { type: "ring", name: "focus", shownBy: "is focused", offset: -width, width: `border:${FOCUS.width}`, color: `color:${FOCUS.color}`,
        radius: `radius:${round}`, onlyIn: { state: states.filter((state) => state !== "disabled") } },
    ],
  }];
}

export const option = { css, svelte, sets };

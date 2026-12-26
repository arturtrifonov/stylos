// How the system makes a button: the element, its styles, and its drawing in Figma. What a
// certain button looks like is in the `look` block of its contract.

import { camelName, typeName } from "../build-ui-types.mjs";
import { FOCUS, MADE_AS, colorAt, iconsOf, valuesOf } from "../lib/look.mjs";
import { OVERHANG } from "../lib/size-levels.mjs";
import { slugPath } from "../lib/registry.mjs";
import { LOOK_SIZES } from "../lib/version.mjs";
import { checkProperties, classOf, colorVar, cssName, dataName, header, ownNames, propOf, rowVar, sheet } from "./shared.mjs";

const { places: PLACES } = MADE_AS.button;
/** The attribute that each property sets. */
const ATTRIBUTES = {
  type: "type", id: "id", name: "name", value: "value", form: "form",
  "description ids": "aria-describedby", onclick: "onclick",
};
/** An empty value is a value, and an empty name or form is none. */
const KEEPS_EMPTY = ["value"];

/** What both files need: names, parts and the property that shows each icon. */
function read(entry) {
  const { look } = entry;
  const icons = iconsOf(entry);
  const label = look.parts.find((name) => !icons.some((icon) => icon.name === name));
  const variants = entry.api.filter(({ name, kind }) => kind === "variant" && !ATTRIBUTES[name]).map(({ name }) => name);
  checkProperties(entry, [...Object.keys(ATTRIBUTES), ...variants, ...look.parts, ...icons.map(({ shownBy }) => shownBy)]);
  return { icons, variants, label, className: classOf(entry), states: MADE_AS.button.states };
}

function css(entry) {
  const { look } = entry;
  const { icons, className, states } = read(entry);
  const { own, use } = ownNames(className);
  // A size and a colour may have the same name, as the text does.
  const ownColor = (place, state) => own(`${place}-color-${state}`);
  const useColor = (place, state) => `var(${ownColor(place, state)})`;
  const [rest, ...others] = states;
  const [variants, tones] = [valuesOf(entry, "variant"), valuesOf(entry, "tone")];
  const everyLook = variants.flatMap((variant) => tones.map((tone) => ({ variant, tone })));
  const color = (place, at, state) => colorAt(look, place, { ...at, state });
  /**
   * The states that set the colour of a place: the first one where it differs from rest, in
   * any variant and tone, and every state after it. A pressed button is hovered too, so
   * active has to take back what only hover changes.
   */
  const changes = Object.fromEntries(PLACES.map((place) => {
    const first = others.findIndex((state) => everyLook.some((at) => color(place, at, state) !== color(place, at, rest)));
    return [place, first < 0 ? [] : others.slice(first)];
  }));
  const has = (place, variant) => tones.some((tone) => states.some((state) => color(place, { variant, tone }, state)));
  const bordered = variants.filter((variant) => has("border", variant));

  const { rule, note, text } = sheet(entry, ["surface"], ["Icon"]);
  rule(`.${className}`, [
    ...Object.keys(LOOK_SIZES).filter((size) => look[size]).map((size) => `${own(size)}: ${rowVar(look[size])}`),
    icons.length && `${own("overhang")}: max(${OVERHANG.least}px, round(calc(${use("icon")} / ${OVERHANG.part}), 1px))`,
    icons.length && `--stylos-icon-footprint: ${use("icon")}`,
    ...PLACES.filter((place) => place !== "border" || bordered.length).map((place) => `${ownColor(place, "now")}: ${useColor(place, rest)}`),
    "position: relative",
    "display: inline-flex",
    "flex: none",
    "align-self: flex-start",
    "justify-self: start",
    "align-items: center",
    "justify-content: center",
    "box-sizing: border-box",
    `height: ${use("height")}`,
    "padding-block: 0",
    `padding-inline: ${use("padding")}`,
    `gap: ${use("gap")}`,
    "margin: 0",
    "border: 0",
    `border-radius: ${use("radius")}`,
    `background-color: ${useColor("fill", "now")}`,
    `color: ${useColor("text", "now")}`,
    "box-shadow: var(--_stylos-surface-shadow)",
    "font-family: var(--stylos-font-family-normal)",
    "font-weight: var(--stylos-font-weight-emphasis)",
    `font-size: ${use("text")}`,
    `line-height: ${use("text")}`,
    "font-stretch: normal",
    `letter-spacing: var(--stylos-font-letter-spacing-style-${look.text_case ?? "normal"})`,
    look.text_case && `text-transform: ${look.text_case}`,
    "text-align: center",
    "white-space: nowrap",
    "vertical-align: middle",
    "cursor: pointer",
    "appearance: none",
    "transition: background-color var(--stylos-motion-duration-micro) var(--stylos-motion-easing-linear)",
  ]);

  if (icons.some(({ side }) => side)) {
    note("The drawing of an icon is narrower than its square, so an icon at the edge moves out by a tenth.");
    for (const { name, side } of icons.filter((icon) => icon.side)) {
      rule(`.${className}[${dataName(name)}]`, [`padding-inline-${side}: calc(${use("padding")} - ${use("overhang")})`]);
    }
  }

  if (bordered.length) {
    note("The border is drawn inside, so every variant has the same width. The empty alternative text\n" +
      " * keeps this box out of the accessibility tree, and an older browser takes the plain line before it.");
    rule(bordered.map((variant) => `.${className}-${variant}::before`), [
      'content: ""',
      'content: "" / ""',
      "position: absolute",
      "inset: 0",
      `border: var(--stylos-border-width-normal) solid ${useColor("border", "now")}`,
      "border-radius: inherit",
      "pointer-events: none",
    ]);
  }

  for (const at of everyLook) {
    rule(`.${className}-${at.variant}[data-tone="${at.tone}"]`, PLACES.filter((place) => has(place, at.variant)).flatMap((place) =>
      [rest, ...changes[place]].map((state) => `${ownColor(place, state)}: ${colorVar(color(place, at, state))}`)));
  }

  for (const state of others) {
    const off = state === "disabled";
    rule([`.${className}[data-state="${state}"]`, `.${className}${off ? ":disabled" : `:enabled:${state}`}`], [
      ...PLACES.filter((place) => changes[place].includes(state)).map((place) => `${ownColor(place, "now")}: ${useColor(place, state)}`),
      off && "box-shadow: none",
      off && "cursor: default",
    ]);
  }

  rule([`.${className}[data-is-focused="true"]:enabled`, `.${className}:enabled:focus-visible`], [
    `outline: ${rowVar(`border/${FOCUS.width}`)} solid ${colorVar(FOCUS.color)}`,
    `outline-offset: ${rowVar(`border/${FOCUS.offset}`)}`,
  ]);
  rule(`.${className}:focus:not(:focus-visible)`, ["outline: none"]);
  rule(`.${className}`, ["transition: none"], "@media (prefers-reduced-motion: reduce)");

  // A variant that keeps its fill at rest and has no border.
  const plain = variants.filter((variant) => !bordered.includes(variant) && has("fill", variant) && !look.colors[variant].fill_on);
  if (plain.length) {
    note("Forced colours repaint a fill as the page, so a variant without a border needs a line to keep its shape.");
    rule(plain.map((variant) => `.${className}-${variant}:not(:focus-visible, [data-is-focused="true"])`), [
      "outline: var(--stylos-border-width-normal) solid ButtonText",
      "outline-offset: calc(-1 * var(--stylos-border-width-normal))",
    ], "@media (forced-colors: active)");
  }
  return text();
}

function svelte(entry) {
  const { look } = entry;
  const { icons, variants, label, className } = read(entry);
  const shown = (name) => `${camelName(name)}Shown`;
  const attribute = ([name, to]) => {
    const property = entry.api.find((item) => item.name === name);
    if (!property) return null;
    const own = camelName(name);
    if (property.default === "" && !KEEPS_EMPTY.includes(name)) return `${to}={${own} || undefined}`;
    return own === to ? `{${own}}` : `${to}={${own}}`;
  };
  const layers = Object.entries(look.colors).map(([variant, { layer }]) => `${JSON.stringify(variant)}: ${layer}`);
  const attributes = [
    ...Object.entries(ATTRIBUTES).map(attribute),
    `class={\`${className} ${className}-\${variant}\`}`,
    `data-surface-layer={{ ${layers.join(", ")} }[variant]}`,
    'data-surface-attachment="in-layout"',
    ...variants.map((name) => `${dataName(name)}={${camelName(name)}}`),
    'disabled={state === "disabled"}',
    ...icons.map(({ name }) => `${dataName(name)}={${shown(name)} ? "" : undefined}`),
  ].filter(Boolean);
  const content = look.parts.map((name) => (name === label ? `{${camelName(name)}}` : `{@render ${shown(name)}?.()}`));
  return `<!-- ${header(entry)} -->
<script lang="ts">
  import "./${slugPath(entry.id)}.css";
  import type { ${typeName(entry.id)} } from "./props.ts";

  let {
${entry.api.map((property) => `    ${propOf(property)},`).join("\n")}
  }: ${typeName(entry.id)} = $props();
${icons.map(({ name, shownBy }) =>
    `  const ${shown(name)} = $derived(${shownBy ? `${camelName(shownBy)} ? ${camelName(name)} : undefined` : camelName(name)});`).join("\n")}
</script>

<button
${attributes.map((line) => `  ${line}`).join("\n")}
>${content.join("")}</button>
`;
}

const title = (text) => text.replaceAll(/(^| )\w/g, (letter) => letter.toUpperCase());

/** A set for every variant, and one tree of parts for all of a set. */
function sets(entry, { own, measure, description }) {
  const { look } = entry;
  const { states } = MADE_AS.button;
  const of = (name) => entry.api.find((item) => item.name === name);
  const axes = { tone: valuesOf(entry, "tone"), size: valuesOf(entry, "size"), state: states };
  const icons = new Map(iconsOf(entry).map((icon) => [icon.name, icon]));

  // The ring stands away from the button, so its corner is rounder by that distance.
  const [offset, corner] = [measure("border", FOCUS.offset), measure("radius", look.radius.replace("radius/", ""))];
  const round = measure.nameOf("radius", corner + offset);
  if (!round) throw new Error(`${entry.file}: no radius is ${corner + offset}, which the focus ring needs around ${look.radius}`);

  const parts = look.parts.map((name) => {
    const icon = icons.get(name);
    if (!icon) return { type: "text", name, property: name, size: own("text"), weight: "font:weight/emphasis", color: "text", upper: look.text_case === "uppercase" };
    // An icon at an edge has a narrower place and hangs out of it, towards that edge.
    const place = icon.side ? { width: own("icon place"), align: icon.side === "start" ? "end" : "start" } : { width: own("icon"), align: "start" };
    return { type: "icon", name, property: name, shownBy: icon.shownBy, size: own("icon"), color: "text", ...place };
  });
  const colors = (variant) => Object.fromEntries(axes.tone.flatMap((tone) => states.map((state) => {
    const { layer } = look.colors[variant];
    const ref = (place) => colorAt(look, place, { variant, tone, state });
    return [`${tone}/${state}`, {
      ...Object.fromEntries(PLACES.map((place) => [place, ref(place) && `color:${ref(place)}`])),
      shadow: layer && state !== "disabled" ? `elevation/${layer}` : null,
    }];
  })));

  return valuesOf(entry, "variant").map((variant) => ({
    page: entry.id,
    name: `${entry.id} ${title(variant)}`,
    description,
    axes,
    start: { tone: of("tone").default, size: of("size").default, state: states[0] },
    // The size of a variant switches the variables, so all sizes use the same ones.
    mode: { collection: "size", axis: "size" },
    properties: [
      { name: "is focused", type: "BOOLEAN", value: false },
      ...look.parts.flatMap((name) => {
        const icon = icons.get(name);
        if (!icon) return [{ name, type: "TEXT", value: of(name).default }];
        return [...(icon.shownBy ? [{ name: icon.shownBy, type: "BOOLEAN", value: of(icon.shownBy).default }] : []), { name, type: "INSTANCE_SWAP" }];
      }),
    ],
    colorsBy: ["tone", "state"],
    colors: colors(variant),
    frame: { align: "center", height: own("height"), padding: own("padding"), gap: own("gap"), radius: own("radius"), fill: "fill", border: "border", shadow: "shadow" },
    parts: [...parts, {
      type: "ring", name: "focus", shownBy: "is focused", offset, radius: `radius:${round}`,
      color: `color:${FOCUS.color}`, width: `border:${FOCUS.width}`, onlyIn: { state: states.filter((state) => state !== "disabled") },
    }],
  }));
}

export const button = { css, svelte, sets };

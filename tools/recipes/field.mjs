// What a box in which a person types and a box that opens a list have in common: the label
// above, the box with its states, and the parts at the two sides of the text. The recipes
// text-field.mjs and select.mjs add the control itself.

import { camelName, pascalName } from "../build-ui-types.mjs";
import { normalShadow } from "../../packages/engine/src/families.mts";
import { inputContract } from "../lib/input-contract.mjs";
import { MADE_AS, iconsOf, valuesOf } from "../lib/look.mjs";
import { OVERHANG } from "../lib/size-levels.mjs";
import { slugPath } from "../lib/registry.mjs";
import { LOOK_SIZES } from "../lib/version.mjs";
import { checkProperties, classOf, rowVar, controlSize, colorRules, ownNames, propOf, sheet } from "./shared.mjs";

const { places, states } = MADE_AS["text field"];
/** What every field writes by itself. The rest are the parts of the look. */
const KNOWN = [
  "size", "state", "validation", "value", "has label", "label text", "has additional text", "additional text",
  "has placeholder", "placeholder text", "is required", "id", "name", "form", "autocomplete", "accessible name",
  "label ids", "description ids", "oninput", "onchange",
];

/** The text of a field. A second one is smaller and lighter. */
const font = (use, size, weight) => [
  "font-family: var(--stylos-font-family-normal)", `font-weight: var(--stylos-font-weight-${weight})`,
  `font-size: ${use(size)}`, `line-height: ${use(size)}`, "letter-spacing: var(--stylos-font-letter-spacing-style-normal)",
];

/**
 * The parts at the two sides of the text: an icon before it, and after it a text, the mark
 * and what the kind of field adds. `own` are the properties that the recipe writes besides
 * the common ones, and `added` are the parts after the text that no property names.
 */
export function readField(entry, { own, added = [] }) {
  const { made_as: kind, parts } = entry.look;
  const icons = iconsOf(entry);
  const shownBy = (name) => entry.api.find((item) => item.kind === "boolean" && item.controls?.includes(name))?.name;
  const at = parts.indexOf("value");
  const [before, after] = [parts.slice(0, at), parts.slice(at + 1)];
  const isIcon = (name) => icons.some((icon) => icon.name === name);
  const leading = before.find(isIcon);
  const trailing = added.length ? undefined : after.find(isIcon);
  const drawn = ["validation", ...added];
  const suffix = after.find((name) => !drawn.includes(name) && !isIcon(name));
  const placed = [leading, "value", ...after.filter((name) => [suffix, ...drawn, trailing].includes(name))].filter(Boolean);
  if (placed.join() !== parts.join()) {
    throw new Error(`${entry.file}: "${kind}" takes one icon before the value, and one text, the mark and ${added.length ? added.join(" and ") : "one icon"} after it`);
  }
  const extra = [leading, suffix, trailing].filter(Boolean);
  const free = extra.filter((name) => !shownBy(name));
  if (free.length) throw new Error(`${entry.file}: "${kind}" needs a boolean property that shows ${free.join(", ")}`);
  const known = [...KNOWN, ...own];
  checkProperties(entry, [...known, ...extra, ...extra.map(shownBy)], known);
  return { leading, trailing, suffix, before, after, shownBy, ...inputContract(entry) };
}

/**
 * The styles of a field.
 *
 * - `control` is the selector of the control inside the box, and `shut` what it has when it
 *   is read only.
 * - `focus` is what shows the focus of the field, when it is more than the focus itself.
 * - `lines` are the declarations of the control, and `inside` writes the rules for what is in it,
 *   such as the placeholder.
 * - `last` is the selector of the icon at the end, and `ending` writes its rules. Both are
 *   absent when the field has none.
 */
export function fieldCss(entry, { leading, suffix, rows, borderWidth }, { control, shut, focus = ":focus", lines, inside, last, ending }) {
  const { look } = entry;
  const className = classOf(entry);
  const { own, use } = ownNames(className);
  const { rule, note, text } = sheet(entry, ["surface"], [look.label, "Icon", look.clear, look.list].filter(Boolean));
  const box = `.${className}-field`;
  const input = `${box} > ${control}`;
  const [lead, trail, words, mark] = ["leading", "trailing", "suffix", "validation"].map((name) => `.${className}-${name}`);

  const open = `:enabled:not(${shut})`;
  const pseudo = { hover: `${open}:hover`, focus: `${open}${focus}`, "read only": shut, disabled: ":disabled" };
  const select = (state, validation) => `.${className}${validation ? `[data-validation="${validation}"]` : ""}` +
    (state === "default" ? "" : `:has(> ${input}${pseudo[state]})`);
  const { start, rules } = colorRules(entry, {
    places, states, by: "validation", values: valuesOf(entry, "validation"), select,
    resolve: (place, state, value) => (rows[`${state}/${value}`] ?? rows[`${state}/off`]).colors[place],
  });

  const empty = ['content: ""', 'content: "" / ""'];
  const quick = "var(--stylos-motion-duration-micro) var(--stylos-motion-easing-linear)";
  const overhang = (icon) => `max(${OVERHANG.least}px, round(calc(${use(icon)} / ${OVERHANG.part}), 1px))`;

  rule(`.${className}`, [
    ...Object.keys(LOOK_SIZES).filter((size) => look[size]).map((size) => `${own(size)}: ${controlSize(`stylos-${entry.family.toLowerCase()}`, size, look[size])}`),
    look.icon && `${own("overhang")}: ${overhang("icon")}`,
    look.icon && `${own("icon place")}: calc(${use("icon")} - ${use("overhang")})`,
    look.clear && `${own("overhang secondary")}: ${overhang("icon_secondary")}`,
    ...start,
    "display: flex",
    "flex-direction: column",
    `gap: ${use("label_gap")}`,
    "min-width: 0",
  ]);
  for (const [selector, changed] of rules) rule(selector, changed);
  rule(`.${className} > .stylos-${slugPath(look.label)}`, [`padding-inline: ${use("label_padding")}`]);
  rule(box, ["position: relative", "isolation: isolate", "z-index: 0", `height: ${use("height")}`, "min-width: 0"]);

  note("Two whole shadows change places by opacity, so neither of them grows. The empty alternative\n" +
    " * text keeps these boxes out of the accessibility tree, and an older browser takes the plain line before it.");
  rule([`${box}::before`, `${box}::after`], [
    ...empty, "position: absolute", "inset: 0", "z-index: -1", `border-radius: ${use("radius")}`, "pointer-events: none", `transition: opacity ${quick}`,
  ]);
  rule(`${box}::before`, ["box-shadow: var(--stylos-input-shadow, var(--_stylos-surface-shadow))", "opacity: 1"]);
  rule(`${box}::after`, ["box-shadow: var(--stylos-focus-base)", "opacity: 0"]);
  rule([`${box}:has(> ${control}${pseudo.focus})::before`, `${box}:has(> ${control}:is(:disabled, ${shut}))::before`], ["opacity: 0"]);
  rule(`${box}:has(> ${control}${pseudo.focus})::after`, ["opacity: 1"]);

  note("The border is inside the box and does not add to its padding. The parts at the sides lie over\n" +
    ` * the ${control === "input" ? "input" : "button"}, and behaviors/input-text.ts measures how much place they take.`);
  const inset = (side) => `calc(${use("padding")} - ${rowVar(borderWidth)} + var(--_stylos-input-${side}-reserve, 0rem))`;
  rule(input, [
    ...lines.start, "box-sizing: border-box", "width: 100%", "height: 100%", "min-width: 0", "margin: 0", "padding-block: 0",
    `padding-inline-start: ${inset("leading")}`, `padding-inline-end: ${inset("trailing")}`,
    `border: ${rowVar(borderWidth)} solid ${use("border color")}`, `border-radius: ${use("radius")}`, "appearance: none",
    `background-color: ${use("fill color")}`, `color: ${use("text color")}`, ...font(use, "text", "emphasis"),
    ...lines.end, `transition: border-color ${quick}`,
  ]);
  inside({ rule, note, use, input });
  rule(`${input}${open}:focus`, ["outline: none"]);
  rule(`${input}:disabled`, ["cursor: default"]);

  const sides = [leading && lead, trail].filter(Boolean);
  rule(sides, ["position: absolute", "display: flex", "align-items: center", `gap: ${use("gap")}`, "min-width: 0", `color: ${use("text color")}`, "pointer-events: none"]);
  rule(trail, ["inset-block: 0", `inset-inline-end: ${use("padding")}`]);
  if (leading || last) {
    note("The drawing of an icon is narrower than its square, so an icon hangs out of its place by a tenth, towards its edge.");
    if (leading) {
      rule(lead, [`--stylos-icon-footprint: ${use("icon")}`, `width: ${use("icon place")}`, `height: ${use("icon")}`,
        `inset-inline-start: ${use("padding")}`, `top: calc((100% - ${use("icon")}) / 2)`]);
      rule(`${lead} > *`, ["position: absolute", "top: 0", "inset-inline-end: 0", `width: ${use("icon")}`, `height: ${use("icon")}`]);
    }
    if (last) ending({ rule, use, trail });
  }
  if (suffix) {
    rule(words, ["flex: none", "overflow: hidden", "text-overflow: ellipsis", "white-space: nowrap", ...font(use, "text_secondary", "base"), `color: ${use("text_secondary color")}`]);
  }
  // The disc behind the mark is as large as a main icon, and takes no place.
  const disc = use(look.icon ? "icon" : "icon_secondary");
  const out = `calc((${use("icon_secondary")} - ${disc}) / 2)`;
  rule(mark, [
    `--stylos-icon-footprint: ${use("icon_secondary")}`, "position: relative", "flex: none",
    `width: ${use("icon_secondary")}`, `height: ${use("icon_secondary")}`, `color: ${use("mark color")}`,
  ]);
  rule(`${mark}::before`, [
    ...empty, "position: absolute", `top: ${out}`, `inset-inline-start: ${out}`, `width: ${disc}`, `height: ${disc}`,
    `background-color: ${use("mark_fill color")}`, "border-radius: var(--stylos-radius-round)",
  ]);
  rule(`${mark} > .stylos-icon`, ["position: relative", "display: block"]);

  note("The place of an icon and of the mark is known before the parts are measured.");
  const reserve = (side, selector, ...widths) => rule(`${box}${selector}`,
    [`--_stylos-input-${side}-reserve: calc(${widths.map((width) => `${width} + ${use("gap")}`).join(" + ")})`]);
  if (leading) reserve("leading", `:has(${lead} > *)`, use("icon place"));
  if (last) reserve("trailing", `:has(${last})`, use("icon place"));
  reserve("trailing", `:has(${mark})`, use("icon_secondary"));
  if (last) reserve("trailing", `:has(${mark}):has(${last})`, use("icon_secondary"), use("icon place"));

  rule([input, `${box}::before`, `${box}::after`], ["transition: none"], "@media (prefers-reduced-motion: reduce)");
  return text();
}

/** The properties in the list that a Svelte file takes. `more` replaces the ones with these names. */
export const fieldProps = (entry, more = {}) => entry.api.map((property) => `    ${more[property.name] ??
  (property.name === "state" ? `state: interactionState = ${JSON.stringify(property.default)}` :
  property.name === "value" ? `value = $bindable(${JSON.stringify(property.default ?? "")})` : propOf(property))},`).join("\n");

/** The lines of the script that find what the field says about itself. */
export function fieldScript(entry, { suffix, shownBy, rows, onlyIn }) {
  const words = suffix && camelName(suffix);
  // Hover and focus are CSS states. Only availability affects the DOM.
  const atRest = Object.values(rows).filter(row => row.state === "default");
  const messages = atRest.filter(row => row.label.validation !== "off").map(row => row.validation);
  const marks = Object.fromEntries(atRest.map(row => [row.validation, row.sign ?? ""]));
  const editable = onlyIn.editable.state.filter(value => valuesOf(entry, "state").includes(value));
  return [
    "  let fieldsetDisabled = $state(false);",
    '  const fieldState = $derived(fieldsetDisabled ? "disabled" : interactionState);',
    "  const messageId = $derived(`${controlId}-message`);",
    "  const labelTextId = $derived(`${controlId}-label`);",
    suffix && "  const suffixId = $derived(`${controlId}-suffix`);",
    `  // Only a field that a person can ${entry.look.made_as === "select" ? "change" : "type in"} has a result of a check, and success needs no words.`,
    `  const editable = $derived(${editable.map(value => `fieldState === "${value}"`).join(" || ")});`,
    "  const outcome = $derived(editable ? validation : \"off\");",
    `  const told = $derived(${messages.map((value) => `outcome === "${value}"`).join(" || ")} ? outcome : "off");`,
    '  const showsMessage = $derived(told !== "off" || hasAdditionalText);',
    `  const describedBy = $derived([descriptionIds, showsMessage ? messageId : undefined${suffix ? `, ${camelName(shownBy(suffix))} && ${words} ? suffixId : undefined` : ""}]`,
    '    .filter(Boolean).join(" ") || undefined);',
    "  // A result without an icon has no mark, and takes no place.",
    `  const mark = $derived((${JSON.stringify(marks)})[outcome]);`,
  ].filter(Boolean).join("\n");
}

/** The label above the box, or the message alone, which the control still points to. */
export function labelMarkup({ look }) {
  const Label = pascalName(look.label);
  return `  {#if hasLabel}
    <${Label}
      {size} {labelText} {hasAdditionalText} {additionalText} {isRequired}
      state={fieldState === "disabled" ? "disabled" : "default"}
      validation={told}
      htmlFor={controlId}
      additionalTextId={messageId}
      {labelTextId}
    />
  {:else if showsMessage}
    <span id={messageId} hidden>{additionalText}</span>
  {/if}`;
}

/**
 * One set for Figma. Whether the field is filled is a variant there, because nobody types
 * or chooses. `value` is the name and the text of the value, `added` draws the parts that
 * the kind of field adds, and `more` are their properties and what they take in each look.
 */
export function fieldSets(entry, { before, after, suffix, shownBy, rows, onlyIn, borderWidth }, { own, description, shadow }, { value, added = {}, properties = [], also = {} }) {
  const { look } = entry;
  const of = (property) => entry.api.find((item) => item.name === property);
  const validations = valuesOf(entry, "validation");
  const words = { size: own("text"), weight: "font:weight/emphasis", width: "fill", cut: true };
  const part = (side) => (name) => {
    if (added[name]) return added[name];
    if (name === "validation") {
      return { type: "mark", name, size: own("icon secondary"), disc: own(look.icon ? "icon" : "icon secondary"),
        icon: "sign", color: "mark", fill: "mark_fill", onlyIn: onlyIn.validated };
    }
    if (name === suffix) {
      return { type: "text", name, property: name, shownBy: shownBy(name), size: own("text secondary"), weight: "font:weight/base", color: "text_secondary" };
    }
    return { type: "icon", name, property: name, shownBy: shownBy(name), size: own("icon"), width: own("icon place"), align: side, color: "text" };
  };
  const extra = [...before, ...after].filter((name) => name !== "validation" && !added[name]);
  return [{
    page: entry.id,
    name: entry.id,
    description,
    axes: { size: valuesOf(entry, "size"), state: states, validation: validations, "is filled": ["false", "true"] },
    start: { size: of("size").default, state: states[0], validation: "off", "is filled": "false" },
    across: ["validation", "is filled"],
    mode: { collection: "size", axis: "size" },
    properties: [
      { name: "has label", type: "BOOLEAN", value: of("has label").default },
      { name: value.name, type: "TEXT", value: value.text },
      { name: "has placeholder", type: "BOOLEAN", value: of("has placeholder").default },
      { name: "placeholder text", type: "TEXT", value: of("placeholder text").default },
      ...extra.sort((a, b) => (a === suffix) - (b === suffix)).flatMap((name) => [
        { name: shownBy(name), type: "BOOLEAN", value: of(shownBy(name)).default },
        name === suffix ? { name, type: "TEXT", value: of(name).default } : { name, type: "INSTANCE_SWAP" },
      ]),
      ...properties,
    ],
    colorsBy: ["state", "validation"],
    colors: Object.fromEntries(Object.entries(rows).map(([key, row]) => [key, {
      ...Object.fromEntries(Object.entries(row.colors).map(([place, color]) => [place, color && `color:${color}`])),
      shadow: normalShadow(row.shadow, shadow),
      sign: row.sign,
      label: row.label,
      ...also,
    }])),
    // The width is only that of the drawing: whoever uses the field gives it one.
    frame: { direction: "column", width: 220, gap: own("label gap") },
    parts: [
      { type: "row", name: "label", width: "fill", padding: own("label padding"), shownBy: "has label", parts: [
        { type: "component", name: look.label, page: look.label, set: look.label, variant: "label", axes: ["size"], width: "fill" },
      ] },
      { type: "row", name: "field", width: "fill", height: own("height"), padding: own("padding"), gap: own("gap"), radius: own("radius"),
        fill: "fill", border: "border", borderWidth: borderWidth.replace("/", ":"), shadow: "shadow", clip: true, parts: [
          ...before.map(part("end")),
          { type: "text", name: "value", property: value.name, color: "text", ...words, onlyIn: onlyIn.filled },
          // The place stays when the placeholder is switched off, so the parts after it do not move.
          { type: "row", name: "placeholder", width: "fill", onlyIn: onlyIn.empty, parts: [
            { type: "text", name: "placeholder text", property: "placeholder text", shownBy: "has placeholder", color: "placeholder", ...words },
          ] },
          ...after.map(part("start")),
        ] },
    ],
  }];
}

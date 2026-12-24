// How the system makes a box in which a person types one line: its label, the box, and the
// parts at its two sides. What a certain field looks like is in the `look` of its contract.

import { camelName, pascalName, typeName } from "../build-ui-types.mjs";
import { MADE_AS, OVERHANG, colorAt, iconsOf, valuesOf } from "../lib/look.mjs";
import { slugPath } from "../lib/registry.mjs";
import { LOOK_SIZES } from "../lib/version.mjs";
import { checkProperties, classOf, colorRules, header, ownNames, propOf, rowVar, sheet } from "./shared.mjs";

const { places, states } = MADE_AS["text field"];
/** The states in which a person can type. Only there does the check of a value say something. */
const OPEN = ["default", "hover", "focus"];
/** The results of a check that need words. Success is told by its mark alone. */
const TOLD = ["error", "warning"];
/** What the recipe writes by itself. The rest are the parts of the look. */
const KNOWN = [
  "type", "size", "state", "validation", "value", "has label", "label text", "has additional text", "additional text",
  "has placeholder", "placeholder text", "is required", "id", "name", "form", "autocomplete", "accessible name",
  "label ids", "description ids", "oninput", "onchange",
];

/** The parts at the two sides of the text: an icon before it, and a text, the mark and an icon after it. */
function read(entry) {
  const { parts } = entry.look;
  const icons = iconsOf(entry);
  const shownBy = (name) => entry.api.find(({ kind, controls }) => kind === "boolean" && controls?.includes(name))?.name;
  const at = parts.indexOf("value");
  const [before, after] = [parts.slice(0, at), parts.slice(at + 1)];
  const isIcon = (name) => icons.some((icon) => icon.name === name);
  const leading = before.find(isIcon);
  const trailing = after.find(isIcon);
  const suffix = after.find((name) => name !== "validation" && !isIcon(name));
  const placed = [leading, "value", ...after.filter((name) => [suffix, "validation", trailing].includes(name))].filter(Boolean);
  if (placed.join() !== parts.join()) {
    throw new Error(`${entry.file}: "text field" takes one icon before the value, and one text, the mark and one icon after it`);
  }
  const extra = [leading, suffix, trailing].filter(Boolean);
  const free = extra.filter((name) => !shownBy(name));
  if (free.length) throw new Error(`${entry.file}: "text field" needs a boolean property that shows ${free.join(", ")}`);
  checkProperties(entry, [...KNOWN, ...extra, ...extra.map(shownBy)], KNOWN);
  return { leading, trailing, suffix, before, after, shownBy };
}

function css(entry) {
  const { look } = entry;
  const { leading, trailing, suffix } = read(entry);
  const className = classOf(entry);
  const { own, use } = ownNames(className);
  const { rule, note, text } = sheet(entry, ["surface"]);
  const [box, input] = [`.${className}-field`, `.${className}-field > input`];
  const [lead, trail, icon, words, mark] = ["leading", "trailing", "icon", "suffix", "validation"].map((name) => `.${className}-${name}`);

  const open = ":enabled:not([readonly])";
  const pseudo = { hover: `${open}:hover`, focus: `${open}:focus`, "read only": "[readonly]", disabled: ":disabled" };
  const select = (state, validation) => `.${className}${validation ? `[data-validation="${validation}"]` : ""}` +
    (state === "default" ? "" : `:has(> ${input}${pseudo[state]})`);
  const { start, rules } = colorRules(entry, { places, states, by: "validation", values: valuesOf(entry, "validation"), select });

  const empty = ['content: ""', 'content: "" / ""'];
  const quick = "var(--stylos-motion-duration-micro) var(--stylos-motion-easing-linear)";
  const font = (size, weight) => [
    "font-family: var(--stylos-font-family-normal)", `font-weight: var(--stylos-font-weight-${weight})`,
    `font-size: ${use(size)}`, `line-height: ${use(size)}`, "letter-spacing: var(--stylos-font-letter-spacing-style-normal)",
  ];

  rule(`.${className}`, [
    ...Object.keys(LOOK_SIZES).filter((size) => look[size]).map((size) => `${own(size)}: ${rowVar(look[size])}`),
    look.icon && `${own("overhang")}: max(${OVERHANG.least}px, round(calc(${use("icon")} / ${OVERHANG.part}), 1px))`,
    look.icon && `${own("icon place")}: calc(${use("icon")} - ${use("overhang")})`,
    ...start,
    "display: flex",
    "flex-direction: column",
    `gap: ${use("label_gap")}`,
    "min-width: 0",
  ]);
  for (const [selector, lines] of rules) rule(selector, lines);
  rule(`.${className} > .stylos-${slugPath(look.label)}`, [`padding-inline: ${use("label_padding")}`]);
  rule(box, ["position: relative", "isolation: isolate", "z-index: 0", `height: ${use("height")}`, "min-width: 0"]);

  note("Two whole shadows change places by opacity, so neither of them grows. The empty alternative\n" +
    " * text keeps these boxes out of the accessibility tree, and an older browser takes the plain line before it.");
  rule([`${box}::before`, `${box}::after`], [
    ...empty, "position: absolute", "inset: 0", "z-index: -1", `border-radius: ${use("radius")}`, "pointer-events: none", `transition: opacity ${quick}`,
  ]);
  rule(`${box}::before`, ["box-shadow: var(--_stylos-surface-shadow)", "opacity: 1"]);
  rule(`${box}::after`, ["box-shadow: var(--stylos-focus-base)", "opacity: 0"]);
  rule([`${box}:has(> input${open}:focus)::before`, `${box}:has(> input:is(:disabled, [readonly]))::before`], ["opacity: 0"]);
  rule(`${box}:has(> input${open}:focus)::after`, ["opacity: 1"]);

  note("The border is inside the box and does not add to its padding. The parts at the sides lie over\n" +
    " * the input, and behaviors/input-text.ts measures how much place they take.");
  const inset = (side) => `calc(${use("padding")} - var(--stylos-border-width-normal) + var(--_stylos-input-${side}-reserve, 0rem))`;
  rule(input, [
    "display: block", "box-sizing: border-box", "width: 100%", "height: 100%", "min-width: 0", "margin: 0", "padding-block: 0",
    `padding-inline-start: ${inset("leading")}`, `padding-inline-end: ${inset("trailing")}`,
    `border: var(--stylos-border-width-normal) solid ${use("border color")}`, `border-radius: ${use("radius")}`, "appearance: none",
    `background-color: ${use("fill color")}`, `color: ${use("text color")}`, ...font("text", "emphasis"),
    "text-overflow: ellipsis", `transition: border-color ${quick}`,
  ]);
  rule(`${input}::placeholder`, [`color: ${use("placeholder color")}`, "opacity: 1"]);
  rule(`${input}:focus`, ["text-overflow: clip"]);
  rule(`${input}${open}:focus`, ["outline: none"]);
  rule(`${input}:disabled`, ["cursor: default"]);

  const sides = [leading && lead, trail].filter(Boolean);
  rule(sides, ["position: absolute", "display: flex", "align-items: center", `gap: ${use("gap")}`, "min-width: 0", `color: ${use("text color")}`, "pointer-events: none"]);
  rule(trail, ["inset-block: 0", `inset-inline-end: ${use("padding")}`]);
  if (leading || trailing) {
    note("The drawing of an icon is narrower than its square, so an icon hangs out of its place by a tenth, towards its edge.");
    const slots = [leading && lead, trailing && icon].filter(Boolean);
    rule(slots, [`--stylos-icon-footprint: ${use("icon")}`, `width: ${use("icon place")}`, `height: ${use("icon")}`]);
    if (leading) rule(lead, [`inset-inline-start: ${use("padding")}`, `top: calc((100% - ${use("icon")}) / 2)`]);
    if (trailing) rule(icon, ["position: relative", "flex: none"]);
    rule(slots.map((slot) => `${slot} > *`), ["position: absolute", "top: 0", `width: ${use("icon")}`, `height: ${use("icon")}`]);
    if (leading) rule(`${lead} > *`, ["inset-inline-end: 0"]);
    if (trailing) rule(`${icon} > *`, ["inset-inline-start: 0"]);
  }
  if (suffix) {
    rule(words, ["flex: none", "overflow: hidden", "text-overflow: ellipsis", "white-space: nowrap", ...font("text_secondary", "base"), `color: ${use("text_secondary color")}`]);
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
  if (trailing) reserve("trailing", `:has(${icon})`, use("icon place"));
  reserve("trailing", `:has(${mark})`, use("icon_secondary"));
  if (trailing) reserve("trailing", `:has(${mark}):has(${icon})`, use("icon_secondary"), use("icon place"));

  rule([input, `${box}::before`, `${box}::after`], ["transition: none"], "@media (prefers-reduced-motion: reduce)");
  return text();
}

function svelte(entry) {
  const { look } = entry;
  const { leading, trailing, suffix, after, shownBy } = read(entry);
  const className = classOf(entry);
  const [slug, Label] = [slugPath(entry.id), pascalName(look.label)];
  const [lead, trail, words] = [leading, trailing, suffix].map((name) => name && camelName(name));
  const [showsLead, showsTrail, showsWords] = [leading, trailing, suffix].map((name) => name && camelName(shownBy(name)));
  const when = { leading: lead && `${showsLead} && ${lead}`, suffix: words && showsWords, validation: "mark", trailing: trail && `${showsTrail} && ${trail}` };
  const marks = Object.fromEntries(["off", ...valuesOf(entry, "validation")].map((value) => [value, look.marks[value] ?? ""]));
  const measured = [lead && `${showsLead} && !!${lead}`, showsWords, "!!mark", trail && `${showsTrail} && !!${trail}`].filter(Boolean);
  const kindOf = (name) => (name === "validation" ? name : name === suffix ? "suffix" : "trailing");
  const written = {
    suffix: `<span class="${className}-suffix" id={suffixId}>{${words}}</span>`,
    validation: `<span class="${className}-validation" aria-hidden="true"><Icon name={mark} /></span>`,
    trailing: `<span class="${className}-icon" data-position="trailing" aria-hidden="true">{@render ${trail}()}</span>`,
  };
  const group = after.map(kindOf).map((kind) => (kind === "trailing" ? `(${when[kind]})` : when[kind])).join(" || ");
  const list = (items) => items.filter(Boolean).join("\n");
  return `<!-- ${header(entry)} -->
<script lang="ts">
  import { untrack } from "svelte";
  import type { HTMLInputAttributes } from "svelte/elements";
  import "./${slug}.css";
  import ${Label} from "../${slugPath(look.label)}/${Label}.svelte";
  import Icon from "../icon/Icon.svelte";
  import type { ${typeName(entry.id)} } from "./props.ts";
  import { inputTextBehavior } from "../../behaviors/input-text.ts";

  let {
${entry.api.map((property) => `    ${property.name === "value" ? `value = $bindable(${JSON.stringify(property.default ?? "")})` : propOf(property)},`).join("\n")}
  }: ${typeName(entry.id)} = $props();

  const instanceId = $props.id();
  const initialValue = untrack(() => value);
  const controlId = $derived(id ?? \`${slug}-\${instanceId}\`);
  const messageId = $derived(\`\${controlId}-message\`);
  const labelTextId = $derived(\`\${controlId}-label\`);
${list([
    suffix && `  const suffixId = $derived(\`\${controlId}-suffix\`);`,
    "  // Only a field that a person can type in has a result of a check, and success needs no words.",
    '  const outcome = $derived(state === "default" ? validation : "off");',
    `  const told = $derived(${TOLD.map((value) => `outcome === "${value}"`).join(" || ")} ? outcome : "off");`,
    '  const showsMessage = $derived(told !== "off" || hasAdditionalText);',
    `  const describedBy = $derived([descriptionIds, showsMessage ? messageId : undefined${suffix ? `, ${showsWords} && ${words} ? suffixId : undefined` : ""}]`,
    '    .filter(Boolean).join(" ") || undefined);',
    "  // A result without an icon has no mark, and takes no place.",
    `  const mark = $derived((${JSON.stringify(marks)})[outcome]);`,
  ])}

  // The measuring starts when a part at the side appears, and a plain field needs none.
  const measure = (parts: boolean[]) => (parts.some(Boolean)
    ? (field: HTMLElement) => inputTextBehavior(field).destroy
    : undefined);
</script>

<div
  class="${className}"
  data-type={type}
  data-size={size}
  data-state={state}
  data-validation={outcome}
  data-is-filled={value !== ""}
  data-has-placeholder={hasPlaceholder}
>
  {#if hasLabel}
    <${Label}
      {size} {labelText} {hasAdditionalText} {additionalText} {isRequired}
      state={state === "disabled" ? "disabled" : "default"}
      validation={told}
      htmlFor={controlId}
      additionalTextId={messageId}
      {labelTextId}
    />
  {:else if showsMessage}
    <span id={messageId} hidden>{additionalText}</span>
  {/if}
  <div class="${className}-field" data-surface-layer="${look.colors.layer}" data-surface-attachment="in-layout"
    {@attach measure([${measured.join(", ")}])}>
    <input
      {type}
      id={controlId}
      {name} {form}
      autocomplete={autocomplete as HTMLInputAttributes["autocomplete"]}
      bind:value
      defaultValue={initialValue}
      placeholder={hasPlaceholder ? placeholderText : undefined}
      disabled={state === "disabled"}
      readonly={state === "read only"}
      required={isRequired}
      aria-label={hasLabel ? undefined : accessibleName}
      aria-labelledby={hasLabel ? labelTextId : labelIds}
      aria-describedby={describedBy}
      aria-invalid={outcome === "error" ? "true" : undefined}
      {oninput} {onchange}
    />
${list([
    leading && `    {#if ${when.leading}}<span class="${className}-leading" data-position="leading" aria-hidden="true">{@render ${lead}()}</span>{/if}`,
    `    {#if ${group}}`,
    `      <span class="${className}-trailing">${after.map(kindOf).map((kind) => `{#if ${when[kind]}}${written[kind]}{/if}`).join("")}</span>`,
    "    {/if}",
  ])}
  </div>
</div>
`;
}

/** One set. Whether the field is filled is a variant in Figma, because nobody types there. */
function sets(entry, { own, description }) {
  const { look } = entry;
  const { before, after, suffix, shownBy } = read(entry);
  const of = (property) => entry.api.find((item) => item.name === property);
  const validations = valuesOf(entry, "validation");
  const looks = states.flatMap((state) => (OPEN.includes(state) ? validations : ["off"]).map((validation) => ({ state, validation })));
  const shadowOf = (state) => (state === "focus" ? "focus/base" : OPEN.includes(state) && look.colors.layer ? `elevation/${look.colors.layer}` : null);
  const words = { size: own("text"), weight: "font:weight/emphasis", width: "fill", cut: true };
  const part = (side) => (name) => {
    if (name === "validation") {
      return { type: "mark", name, size: own("icon secondary"), disc: own(look.icon ? "icon" : "icon secondary"),
        icon: "sign", color: "mark", fill: "mark_fill", onlyIn: { validation: Object.keys(look.marks) } };
    }
    if (name === suffix) {
      return { type: "text", name, property: name, shownBy: shownBy(name), size: own("text secondary"), weight: "font:weight/base", color: "text_secondary" };
    }
    return { type: "icon", name, property: name, shownBy: shownBy(name), size: own("icon"), width: own("icon place"), align: side, color: "text" };
  };
  const extra = [...before, ...after].filter((name) => name !== "validation");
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
      { name: "value", type: "TEXT", value: "Input text" },
      { name: "has placeholder", type: "BOOLEAN", value: of("has placeholder").default },
      { name: "placeholder text", type: "TEXT", value: of("placeholder text").default },
      ...extra.sort((a, b) => (a === suffix) - (b === suffix)).flatMap((name) => [
        { name: shownBy(name), type: "BOOLEAN", value: of(shownBy(name)).default },
        name === suffix ? { name, type: "TEXT", value: of(name).default } : { name, type: "INSTANCE_SWAP" },
      ]),
    ],
    colorsBy: ["state", "validation"],
    colors: Object.fromEntries(looks.map((at) => [`${at.state}/${at.validation}`, {
      ...Object.fromEntries(places.map((place) => [place, colorAt(look, place, at)]).map(([place, color]) => [place, color && `color:${color}`])),
      shadow: shadowOf(at.state),
      sign: look.marks[at.validation] ?? null,
      // Which variant of the label stands above the box.
      label: { state: at.state === "disabled" ? "disabled" : "default", validation: TOLD.includes(at.validation) ? at.validation : "off" },
    }])),
    // The width is only that of the drawing: whoever uses the field gives it one.
    frame: { direction: "column", width: 220, gap: own("label gap") },
    parts: [
      { type: "row", name: "label", width: "fill", padding: own("label padding"), shownBy: "has label", parts: [
        { type: "component", name: look.label, page: look.label, set: look.label, variant: "label", axes: ["size"], width: "fill" },
      ] },
      { type: "row", name: "field", width: "fill", height: own("height"), padding: own("padding"), gap: own("gap"), radius: own("radius"),
        fill: "fill", border: "border", shadow: "shadow", clip: true, parts: [
          ...before.map(part("end")),
          { type: "text", name: "value", property: "value", color: "text", ...words, onlyIn: { "is filled": ["true"] } },
          // The place stays when the placeholder is switched off, so the parts after it do not move.
          { type: "row", name: "placeholder", width: "fill", onlyIn: { "is filled": ["false"] }, parts: [
            { type: "text", name: "placeholder text", property: "placeholder text", shownBy: "has placeholder", color: "placeholder", ...words },
          ] },
          ...after.map(part("start")),
        ] },
    ],
  }];
}

export const textField = { css, svelte, sets };

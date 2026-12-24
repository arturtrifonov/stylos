// Reads the `look` block of a contract: what the system must be told to make the
// component. Everything else it knows from the rest of the contract, or from
// MADE_AS below. The fields are described in docs/components/registry/README.md.
//
// A look names rows and roles, never values, so one look serves every setting
// that a product may choose.

import { readManifest } from "./icon-preset.mjs";
import { LOOK_SIZES, loadDensity } from "./version.mjs";
import { loadCanonical } from "./tokens.mjs";

/**
 * What a component can be made as, and what the system then knows without being told.
 *
 * - `states` are the ones that are drawn, from the weakest to the strongest: the browser
 *   supplies hover, active and focus, so the contract's own `state` does not list them.
 * - `properties` are the variant properties that the contract must have.
 * - `needs` and `may` are the fields of the look, apart from `made_as` and `except`.
 * - `places` are what has a colour. Each one in `always` has it at rest too.
 * - `beside` are the other fields of a group of colours.
 * - `texts` is how many text properties the parts have, and `parts` are the parts that must
 *   be there by name.
 * - `marks` is the property whose values have an icon of their own, and `signs` are the parts
 *   that always have one.
 */
export const MADE_AS = {
  button: {
    states: ["default", "hover", "active", "disabled"],
    properties: ["variant", "tone", "size", "state"],
    needs: ["height", "padding", "gap", "text", "radius", "parts", "colors"],
    may: ["icon", "text_case"],
    places: ["fill", "border", "text"],
    always: ["text"],
    beside: ["layer", "fill_on"],
    texts: 1,
    parts: [],
  },
  // An icon that a person can press. It stands inside another component, and takes no more
  // place than an icon.
  "inner button": {
    states: ["default", "hover", "active", "disabled"],
    properties: ["state"],
    needs: ["height", "colors"],
    may: [],
    places: ["fill", "text"],
    always: ["text"],
    beside: ["fill_on"],
    parts: [],
  },
  // The name of a control, the mark of a required one, and a line under the name.
  label: {
    states: ["default", "disabled"],
    properties: ["size", "state", "validation"],
    needs: ["gap", "text", "text_secondary", "parts", "colors"],
    may: [],
    places: ["text", "marker", "text_secondary"],
    always: ["text", "marker", "text_secondary"],
    beside: [],
    texts: 2,
    parts: [],
  },
  // A box in which a person types one line, with its label above it.
  "text field": {
    states: ["default", "hover", "focus", "read only", "disabled"],
    properties: ["type", "size", "state", "validation"],
    needs: ["label", "label_gap", "label_padding", "height", "padding", "gap", "radius", "icon_secondary",
      "text", "text_secondary", "parts", "marks", "colors"],
    may: ["icon"],
    places: ["fill", "border", "text", "placeholder", "text_secondary", "mark", "mark_fill"],
    always: ["fill", "border", "text", "placeholder", "text_secondary"],
    beside: ["layer"],
    parts: ["value", "validation"],
    marks: "validation",
  },
  // A box that shows the chosen option and opens a list with the others.
  select: {
    states: ["default", "hover", "focus", "read only", "disabled"],
    properties: ["size", "state", "validation"],
    needs: ["label", "clear", "list", "label_gap", "label_padding", "height", "padding", "gap", "radius", "icon", "icon_secondary",
      "text", "text_secondary", "parts", "marks", "colors"],
    may: [],
    places: ["fill", "border", "text", "placeholder", "text_secondary", "mark", "mark_fill"],
    always: ["fill", "border", "text", "placeholder", "text_secondary"],
    beside: ["layer"],
    parts: ["value", "clear", "validation", "arrow"],
    marks: "validation",
    signs: ["clear", "arrow"],
  },
  // One row of a list, which a person chooses.
  option: {
    states: ["default", "hover", "active", "disabled"],
    properties: ["size", "state", "is selected"],
    needs: ["padding", "padding_block", "gap", "line_gap", "icon", "text", "text_secondary", "radius", "parts", "marks", "colors"],
    may: [],
    places: ["fill", "text", "text_secondary"],
    always: ["text", "text_secondary"],
    beside: ["fill_on"],
    texts: 2,
    parts: ["is selected"],
    marks: "is selected",
  },
  // The panel with the options, and the bands above and below them.
  list: {
    states: ["default"],
    properties: ["size"],
    needs: ["option", "visible_options", "padding", "padding_end", "band_padding", "band_gap", "back_padding", "radius", "colors"],
    may: [],
    places: ["fill", "border", "divider"],
    always: ["fill", "border", "divider"],
    beside: ["layer"],
    parts: [],
  },
};

/** The fields that name another component, which is a part of this one. */
export const INNER = ["label", "clear", "list", "option"];

/** What no product changes, and what code and Figma both draw: the ring of the focus. */
export const FOCUS = { width: "width/thick", offset: "width/thick", color: "border/primary" };

/**
 * The drawing of an icon is narrower than its square, so an icon at the edge moves out by
 * a part of its size. The least is in pixels, and the result is whole.
 */
export const OVERHANG = { part: 10, least: 2 };
export const overhang = (icon) => Math.max(OVERHANG.least, Math.round(icon / OVERHANG.part));

const CONDITIONS = ["variant", "tone", "state", "validation", "is selected"];

const isGroup = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const property = (entry, name) => entry.api.find((item) => item.name === name);
export const valuesOf = (entry, name) => (property(entry, name)?.values ?? []).map(({ value }) => value);

/** The icons among the parts: the property that shows each one, and the edge that it touches. */
export function iconsOf(entry) {
  const { parts } = entry.look;
  return parts.flatMap((name, i) => (property(entry, name)?.kind !== "instance" ? [] : [{
    name,
    // Only the first and the last part touch the padding.
    side: i === 0 ? "start" : i === parts.length - 1 ? "end" : null,
    shownBy: entry.api.find(({ kind, controls }) => kind === "boolean" && controls?.includes(name))?.name ?? null,
  }]));
}

/** Every name that a look may point to: the rows of a size, the steps, the radii, the colours and the icons. */
export function readVocabulary(root) {
  const { size, spaces } = loadDensity(root).system;
  const collections = loadCanonical(root);
  const names = (name) => [...collections.find((collection) => collection.name === name).tokens.keys()];
  return {
    height: [...size.height.keys()],
    text: [...size.text.keys()],
    space: [...size.space.keys(), ...[...spaces.keys()].map((step) => `space/${step}`)],
    radius: names("radius").map((name) => `radius/${name}`),
    color: names("color"),
    icon: readManifest(root).registered,
  };
}

/**
 * The colour of one place in one variant, tone, state and validation, or null where
 * nothing is drawn. The last exception that fits wins, and it may say null.
 */
export function colorAt({ colors, except = [] }, place, at) {
  const own = at.variant === undefined ? colors : colors[at.variant];
  const fits = (rule) => rule[place] !== undefined && CONDITIONS.every((key) => !rule[key] || rule[key] === at[key]);
  const drawn = place !== "fill" || !own.fill_on || own.fill_on.includes(at.state);
  const exception = except.findLast(fits);
  const name = exception ? exception[place] : drawn ? own[place] : undefined;
  return name?.replace("{tone}", at.tone).replace("{state}", at.state) ?? null;
}

/** What is wrong with the look of one contract. An empty list means that it can be made. */
export function lookErrors(entry, vocabulary) {
  const { look } = entry;
  if (look === null || look === undefined) return [];
  if (!isGroup(look)) return [`${entry.file}: look must be a group of fields`];
  const errors = [];
  const fail = (message) => errors.push(`${entry.file}: look${message}`);
  const oneOf = (list) => `Expected one of ${list.join(", ")}`;
  const unknown = (group, known, at = "") => {
    for (const key of Object.keys(group)) if (!known.includes(key)) fail(`${at}.${key} is not a known field. ${oneOf(known)}`);
  };

  const made = MADE_AS[look.made_as];
  if (!made) {
    fail(`.made_as is ${JSON.stringify(look.made_as)}. ${oneOf(Object.keys(MADE_AS))}`);
    return errors;
  }
  const keys = [...made.needs, ...made.may];
  unknown(look, ["made_as", ...keys, "except"]);
  for (const name of made.properties) {
    if (valuesOf(entry, name).length === 0) fail(`.made_as "${look.made_as}" needs the variant property "${name}" in api`);
  }
  for (const key of made.needs) if (look[key] === undefined) fail(`.${key} is missing`);
  for (const [key, group] of Object.entries(LOOK_SIZES)) {
    if (keys.includes(key) && look[key] !== undefined && !vocabulary[group].includes(look[key])) {
      fail(`.${key} points to ${JSON.stringify(look[key])}. ${oneOf(vocabulary[group])}`);
    }
  }
  if (look.text_case !== undefined && look.text_case !== "uppercase") fail('.text_case is "uppercase" or absent');
  for (const key of INNER) if (keys.includes(key) && look[key] !== undefined && !entry.uses.includes(look[key])) {
    fail(`.${key} is ${JSON.stringify(look[key])}, which is not in the list \`uses\` of the contract`);
  }
  if (look.visible_options !== undefined && !(typeof look.visible_options === "number" && look.visible_options >= 1)) fail(".visible_options must be a number from 1");

  const parts = Array.isArray(look.parts) ? look.parts : [];
  const kinds = parts.map((name) => property(entry, name)?.kind);
  parts.forEach((name, i) => {
    if (!["instance", "text"].includes(kinds[i]) && !made.parts.includes(name)) fail(`.parts has "${name}", which is not an instance or a text property in api`);
    if (parts.indexOf(name) !== i) fail(`.parts has "${name}" twice`);
  });
  if (look.parts !== undefined) {
    if (made.texts && kinds.filter((kind) => kind === "text").length !== made.texts) {
      fail(`.parts needs exactly ${made.texts === 1 ? "one text property" : `${made.texts} text properties`}`);
    }
    for (const name of made.parts) if (!parts.includes(name)) fail(`.parts needs "${name}"`);
  }
  if (kinds.includes("instance") && look.icon === undefined) fail(".icon is missing, and .parts has an icon");

  // The colours can be resolved only when both groups have the right shape.
  const { colors } = look;
  const before = errors.length;
  const variants = made.properties.includes("variant") ? valuesOf(entry, "variant") : [];
  const group = (own, at) => {
    unknown(own, [...made.beside, ...made.places], at);
    for (const place of made.always) if (own[place] === undefined) fail(`${at}.${place} is missing`);
    if (made.beside.includes("layer") && (!Number.isInteger(own.layer) || own.layer < 0)) fail(`${at}.layer must be a whole number from 0`);
    if (own.fill_on !== undefined && !(Array.isArray(own.fill_on) && own.fill && own.fill_on.every((state) => made.states.includes(state)))) {
      fail(`${at}.fill_on needs a fill, and a list of its states. ${oneOf(made.states)}`);
    }
  };
  if (colors !== undefined && !isGroup(colors)) fail(variants.length ? ".colors needs a group for each variant" : ".colors must be a group of fields");
  else if (isGroup(colors) && !variants.length) group(colors, ".colors");
  else if (isGroup(colors)) {
    for (const variant of variants) if (!isGroup(colors[variant])) fail(`.colors needs a group for the variant "${variant}"`);
    for (const [variant, own] of Object.entries(colors)) {
      if (!variants.includes(variant)) fail(`.colors.${variant} is not a value of the property "variant"`);
      if (isGroup(own)) group(own, `.colors.${variant}`);
    }
  }
  const known = {
    variant: variants, tone: made.properties.includes("tone") ? valuesOf(entry, "tone") : [], state: made.states,
    ...Object.fromEntries(["validation", "is selected"].map((name) => [name, made.properties.includes(name) ? valuesOf(entry, name) : []])),
  };
  const conditions = CONDITIONS.filter((key) => known[key].length);
  if (look.except !== undefined && !(Array.isArray(look.except) && look.except.every(isGroup))) fail(".except must be a list of groups");
  else (look.except ?? []).forEach((rule, i) => {
    const at = `.except[${i}]`;
    unknown(rule, [...conditions, ...made.places], at);
    for (const key of conditions) {
      if (rule[key] !== undefined && !known[key].includes(rule[key])) fail(`${at}.${key} is ${JSON.stringify(rule[key])}. ${oneOf(known[key])}`);
    }
    if (!conditions.some((key) => rule[key] !== undefined)) fail(`${at} fits everything. Write its colours in .colors`);
    if (!made.places.some((key) => rule[key] !== undefined)) fail(`${at} changes nothing. ${oneOf(made.places)}`);
  });
  if (keys.includes("marks") && look.marks !== undefined) {
    if (!isGroup(look.marks)) fail(`.marks must be a group: the name of an icon for each value of ${made.marks}`);
    else {
      const signs = made.signs ?? [];
      unknown(look.marks, [...known[made.marks], ...signs], ".marks");
      for (const name of signs) if (look.marks[name] === undefined) fail(`.marks.${name} is missing`);
      for (const name of Object.values(look.marks)) if (!vocabulary.icon.includes(name)) fail(`.marks has the icon ${JSON.stringify(name)}, which is not registered`);
    }
  }
  if (errors.length > before || !isGroup(colors)) return errors;

  // Every place in every look that the component can have.
  const missing = new Set();
  const all = conditions.reduce((list, key) => list.flatMap((at) => known[key].map((value) => ({ ...at, [key]: value }))), [{}]);
  for (const at of all) for (const place of made.places) {
    const name = colorAt(look, place, at);
    if (name && !vocabulary.color.includes(name)) missing.add(name);
  }
  for (const name of missing) fail(` takes the colour "${name}", which tokens/color.yaml does not have`);
  for (const value of Object.keys(look.marks ?? {}).filter((name) => known[made.marks].includes(name))) for (const place of ["mark", "mark_fill"].filter((name) => made.places.includes(name))) {
    if (!colorAt(look, place, { state: made.states[0], [made.marks]: value })) fail(` gives the mark of "${value}" no colour for ${place}`);
  }
  return errors;
}

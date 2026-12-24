// Reads the `look` block of a contract: what the system must be told to make the
// component. Everything else it knows from the rest of the contract, or from
// MADE_AS below. The fields are described in docs/components/registry/README.md.
//
// A look names rows and roles, never values, so one look serves every setting
// that a product may choose.

import { LOOK_SIZES, loadDensity } from "./version.mjs";
import { loadCanonical } from "./tokens.mjs";

/**
 * What a component can be made as, and what the system then knows without being told.
 * `states` are the ones that are drawn: the browser supplies hover and active, so the
 * contract's own `state` property does not list them.
 */
export const MADE_AS = {
  button: {
    states: ["default", "hover", "active", "disabled"],
    properties: ["variant", "tone", "size", "state"],
    needs: ["height", "padding", "gap", "text", "radius", "parts", "colors"],
  },
};

export const PLACES = ["fill", "border", "text"];

/** What no product changes, and what code and Figma both draw: the ring of the focus. */
export const FOCUS = { width: "width/thick", offset: "width/thick", color: "border/primary" };

/**
 * The drawing of an icon is narrower than its square, so an icon at the edge moves out by
 * a part of its size. The least is in pixels, and the result is whole.
 */
export const OVERHANG = { part: 10, least: 2 };
export const overhang = (icon) => Math.max(OVERHANG.least, Math.round(icon / OVERHANG.part));

const CONDITIONS = ["variant", "tone", "state"];
const KEYS = ["made_as", ...Object.keys(LOOK_SIZES), "text_case", "parts", "colors", "except"];
const COLOR_KEYS = ["layer", "fill_on", ...PLACES];

const isGroup = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const property = (entry, name) => entry.api.find((item) => item.name === name);
export const valuesOf = (entry, name) => (property(entry, name)?.values ?? []).map(({ value }) => value);

/** The icons among the parts: the property that shows each one, and the edge that it touches. */
export function iconsOf(entry) {
  const { parts } = entry.look;
  return parts.flatMap((name, i) => (property(entry, name).kind !== "instance" ? [] : [{
    name,
    // Only the first and the last part touch the padding.
    side: i === 0 ? "start" : i === parts.length - 1 ? "end" : null,
    shownBy: entry.api.find(({ kind, controls }) => kind === "boolean" && controls?.includes(name))?.name ?? null,
  }]));
}

/** Every name that a look may point to: the rows of a size, the steps, the radii and the colours. */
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
  };
}

/**
 * The colour of one place in one variant, tone and state, or null where nothing is
 * drawn. The last exception that fits wins.
 */
export function colorAt({ colors, except = [] }, place, at) {
  const own = colors[at.variant];
  const fits = (rule) => rule[place] && CONDITIONS.every((key) => !rule[key] || rule[key] === at[key]);
  const drawn = place !== "fill" || !own.fill_on || own.fill_on.includes(at.state);
  const name = except.findLast(fits)?.[place] ?? (drawn ? own[place] : undefined);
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

  unknown(look, KEYS);
  const made = MADE_AS[look.made_as];
  if (!made) {
    fail(`.made_as is ${JSON.stringify(look.made_as)}. ${oneOf(Object.keys(MADE_AS))}`);
    return errors;
  }
  for (const name of made.properties) {
    if (valuesOf(entry, name).length === 0) fail(`.made_as "${look.made_as}" needs the variant property "${name}" in api`);
  }
  for (const key of made.needs) if (look[key] === undefined) fail(`.${key} is missing`);
  for (const [key, group] of Object.entries(LOOK_SIZES)) {
    if (look[key] !== undefined && !vocabulary[group].includes(look[key])) {
      fail(`.${key} points to ${JSON.stringify(look[key])}. ${oneOf(vocabulary[group])}`);
    }
  }
  if (look.text_case !== undefined && look.text_case !== "uppercase") fail('.text_case is "uppercase" or absent');

  const parts = Array.isArray(look.parts) ? look.parts : [];
  const kinds = parts.map((name) => property(entry, name)?.kind);
  parts.forEach((name, i) => {
    if (!["instance", "text"].includes(kinds[i])) fail(`.parts has "${name}", which is not an instance or a text property in api`);
    if (parts.indexOf(name) !== i) fail(`.parts has "${name}" twice`);
  });
  if (look.parts !== undefined && kinds.filter((kind) => kind === "text").length !== 1) fail(".parts needs exactly one text property");
  if (kinds.includes("instance") && look.icon === undefined) fail(".icon is missing, and .parts has an icon");

  // The colours can be resolved only when both groups have the right shape.
  const { colors } = look;
  const before = errors.length;
  const variants = valuesOf(entry, "variant");
  if (colors !== undefined && !isGroup(colors)) fail(".colors needs a group for each variant");
  if (isGroup(colors)) {
    for (const variant of variants) if (!isGroup(colors[variant])) fail(`.colors needs a group for the variant "${variant}"`);
    for (const [variant, own] of Object.entries(colors)) {
      if (!variants.includes(variant)) fail(`.colors.${variant} is not a value of the property "variant"`);
      if (!isGroup(own)) continue;
      unknown(own, COLOR_KEYS, `.colors.${variant}`);
      if (own.text === undefined) fail(`.colors.${variant}.text is missing`);
      if (!Number.isInteger(own.layer) || own.layer < 0) fail(`.colors.${variant}.layer must be a whole number from 0`);
      if (own.fill_on !== undefined && !(Array.isArray(own.fill_on) && own.fill && own.fill_on.every((state) => made.states.includes(state)))) {
        fail(`.colors.${variant}.fill_on needs a fill, and a list of its states. ${oneOf(made.states)}`);
      }
    }
  }
  const known = { variant: variants, tone: valuesOf(entry, "tone"), state: made.states };
  if (look.except !== undefined && !(Array.isArray(look.except) && look.except.every(isGroup))) fail(".except must be a list of groups");
  else (look.except ?? []).forEach((rule, i) => {
    const at = `.except[${i}]`;
    unknown(rule, [...CONDITIONS, ...PLACES], at);
    for (const key of CONDITIONS) {
      if (rule[key] !== undefined && !known[key].includes(rule[key])) fail(`${at}.${key} is ${JSON.stringify(rule[key])}. ${oneOf(known[key])}`);
    }
    if (!CONDITIONS.some((key) => rule[key] !== undefined)) fail(`${at} fits everything. Write its colours in .colors`);
    if (!PLACES.some((key) => rule[key] !== undefined)) fail(`${at} changes nothing. ${oneOf(PLACES)}`);
  });
  if (errors.length > before || !isGroup(colors)) return errors;

  const missing = new Set();
  for (const variant of known.variant) for (const tone of known.tone) for (const state of known.state) for (const place of PLACES) {
    const name = colorAt(look, place, { variant, tone, state });
    if (name && !vocabulary.color.includes(name)) missing.add(name);
  }
  for (const name of missing) fail(` takes the colour "${name}", which tokens/color.yaml does not have`);
  return errors;
}

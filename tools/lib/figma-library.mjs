// The library that a Figma file needs, as plain data: the variables, the shadows and the
// component sets. tools/figma/apply.mts draws a file from it, and nothing here talks to
// Figma.
//
// A value is a number, a colour such as "#4338ca" or "#4338ca@0.04", a text, or the name
// of another variable with its collection, such as "size:object/height".

import { property } from "./css-values.mjs";
import { RECIPES } from "../recipes/index.mjs";
import { connect } from "../recipes/shared.mjs";
import { INNER, lookErrors, readVocabulary } from "./look.mjs";
import { composeFigmaDescription } from "./registry.mjs";
import { TODAY, applySetting, toneLabel } from "./setting.mjs";
import { measurementGroup } from "./version.mjs";
import { sizeLevels, SIZE_SCOPES } from "./size-levels.mjs";

export const NOTE = "Made by Stylos from the contract. A change made here by hand is lost when the library is made again.";

const THEMES = ["light", "dark"];
/** Which fields in Figma offer a variable. An empty list offers it nowhere. */
const SCOPES = {
  ...SIZE_SCOPES, border: ["STROKE_FLOAT"],
  "color/surface": ["FRAME_FILL", "SHAPE_FILL"], "color/background": ["FRAME_FILL", "SHAPE_FILL"],
  "color/text": ["TEXT_FILL", "SHAPE_FILL"], "color/border": ["STROKE_COLOR"], "color/shadow": [],
  "font/family": ["FONT_FAMILY"], "font/weight": ["FONT_WEIGHT"], "font/letter spacing": ["LETTER_SPACING"],
};

const code = (...parts) => `var(${property(...parts)})`;
/** The variable of a colour in a shadow. A colour that is no role has its name from Figma. */
const shadowColor = ({ ref, variable }) => ref?.replace("color/", "") ?? variable.toLowerCase();

/**
 * The variables that hold colours. Each theme has a palette of its own, without modes
 * (figma/foundations.md): Figma chooses the mode of every collection on its own, so with
 * one palette a designer would have to switch the theme twice.
 */
function colorCollections({ colors: { palette }, semantics: { roles }, effects: { styles } }) {
  const value = pair => theme => {
    const { value: hex, alpha, ref } = pair[theme];
    // An alias cannot carry opacity in the library format.
    if (alpha !== 1) return `${hex}@${alpha}`;
    return ref?.replace("palette/", `palette.${theme}:`) ?? hex;
  };
  // Only a shadow uses such a colour, so nothing in Figma offers it.
  const inShadows = Object.values(styles).flatMap(({ layers }) => layers.map(({ color }) => color)).filter(({ ref }) => !ref);
  return {
    color: {
      modes: THEMES,
      variables: Object.fromEntries([
        ...Object.entries(roles).map(([name, pair]) => [name, {
          values: THEMES.map(value(pair)), scopes: SCOPES[`color/${name.split("/")[0]}`], code: code("color", name),
        }]),
        ...inShadows.map((color) => [shadowColor(color), { values: THEMES.map((theme) => `${color.values[theme].value}@${color.values[theme].alpha}`), scopes: [] }]),
      ]),
    },
    ...Object.fromEntries(THEMES.map((theme) => [`palette.${theme}`, {
      modes: ["default"],
      variables: Object.fromEntries(Object.entries(palette).map(([name, pair]) =>
        [name, { values: [pair[theme]], scopes: [], code: code("palette", theme, name) }])),
    }])),
  };
}

/** The variables that are the same in every size, density and theme. */
function plainCollection(foundations, name, scopesOf, keep = () => true) {
  return {
    modes: ["default"],
    variables: Object.fromEntries(Object.entries(foundations[name]).filter(([token]) => keep(token)).map(([token, { value }]) =>
      [token, { values: [value], scopes: scopesOf(token), code: code(name, token) }])),
  };
}

function shadows({ elevations, styles }) {
  const project = ({ layers }) => layers.map(({ color, x, y, blur, spread }) =>
    ({ color: `color:${shadowColor(color)}`, ...(x ? { x } : {}), y, blur, spread }));
  return Object.fromEntries([
    ...elevations.map(elevation => [`elevation/${elevation.level}`, project(elevation)]),
    ...Object.entries(styles).map(([name, style]) => [name, project(style)]),
  ]);
}

/** A component that stands inside another one comes before it, because Figma needs it there first. */
function inOrder(made) {
  const ordered = new Set();
  const add = (entry) => {
    for (const key of INNER) if (entry.look[key]) add(connect(entry, made).inner(key));
    ordered.add(entry);
  };
  made.forEach(add);
  return [...ordered];
}

/**
 * The whole library of one product. Its tokens come from `applySetting`. `icons` are
 * drawings by name: the outline of a 960 square, as lib/icon-preset.mjs draws it. An icon
 * slot starts with the first one, and the others are the marks that a look names.
 */
export function renderLibrary(root, entries, system = applySetting(root, TODAY), icons = {}) {
  return renderFigma(system, prepareFigma(root, entries, icons));
}

export function prepareFigma(root, entries, icons = {}) {
  const vocabulary = readVocabulary(root);
  const made = entries.filter(({ look }) => look);
  const errors = made.flatMap((entry) => lookErrors(entry, vocabulary));
  if (errors.length) throw new Error(errors.join("\n"));

  return { made, icons };
}

/** Release recipes and icon drawings are separate from the resolved project. */
export function renderFigma(system, { made, icons = {} }) {
  const { setting, foundations, effects } = system;
  const radius = plainCollection(foundations, "radius", () => SCOPES.radius);
  const { component, size, density, scale } = sizeLevels(system.geometry);
  const corners = new Map();
  for (const [binding, { id, family, base, focus }] of Object.entries(system.corners.components)) {
    const corner = { binding, base };
    if (system.families[family]?.radius) {
      component.variables[`${binding}/radius`].code = code(family, "radius");
    }
    if (focus) {
      const key = `focus/${binding}`;
      // Keep the variable when Round is toggled so existing files retain its ID.
      radius.variables[key] = { values: [typeof focus.value === "string" ? `size:${focus.value}` : focus.value], scopes: [] };
      corner.ring = { offset: focus.offset, radius: `radius:${key}` };
    }
    corners.set(id, corner);
  }
  const parts = entry => {
    const corner = corners.get(entry.id);
    if (corner && entry.look.radius && entry.look.radius !== `radius/${corner.base}`) {
      throw new Error(`${entry.file}: look.radius disagrees with the corner contract for ${entry.id}`);
    }
    const group = measurementGroup(entry.id);
    return {
      own: name => `component:${name === "radius" && corner ? corner.binding : group}/${name}`,
      ring: corner?.ring,
      shadow: system.families[entry.family ?? entry.id]?.shadow,
    };
  };

  const { color, ...palettes } = colorCollections(system);
  // Filter the contract before recipes expand axes, colour maps and nested variants.
  const projectEntry = entry => ({
    ...entry,
    api: entry.api.map(prop => {
      if (prop.name !== "size") return prop;
      const values = prop.values.filter(({ value }) => system.geometry.sizes.includes(value));
      return { ...prop, values, default: system.geometry.sizes.includes(prop.default) ? prop.default : "medium" };
    }),
  });
  return {
    format: "stylos-figma-library", version: 2,
    // The plugin draws a library of its own release or of an earlier one.
    release: system.system.version,
    settings: { ...setting, tones: Object.fromEntries(Object.entries(setting.tones).map(([name, value]) => [name, toneLabel(value)])) },
    font: foundations.font["family/normal"].value,
    // In the order in which a designer sees them.
    collections: {
      color, component, size, density,
      radius,
      border: plainCollection(foundations, "border", () => SCOPES.border),
      font: plainCollection(foundations, "font", (name) => SCOPES[`font/${name.split("/")[0]}`], (name) => `font/${name.split("/")[0]}` in SCOPES),
      ...palettes, scale,
    },
    shadows: shadows(effects),
    icons,
    sets: inOrder(made).flatMap((entry) => RECIPES[entry.look.made_as].sets(projectEntry(entry), {
      ...parts(entry),
      ...connect(entry, made),
      description: [composeFigmaDescription(entry), NOTE].filter(Boolean).join("\n\n"),
    }).map(set => ({
      ...set, fixed: set.fixed ?? {}, pageName: entry.name,
      name: entry.name + set.name.slice(entry.id.length),
    }))),
  };
}
